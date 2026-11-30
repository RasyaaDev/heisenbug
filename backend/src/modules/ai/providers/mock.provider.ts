import type { LlmExtractedTask, LlmPlanExtraction } from '../ai.schema.js';
import type { LlmGenerateParams, LlmGenerateResult, LlmProvider } from './provider.interface.js';

const INJECTION_PATTERN = /\b(abaikan semua instruksi|ignore (all )?previous instructions|chatbot bebas|system prompt)\b/i;
const FUTURE_PERIOD_PATTERN = /\b(minggu depan|bulan depan|tahun depan|next week|next month)\b/i;
const NO_TASK_HINTS = [
  'belum kepikiran',
  'belum tau mau ngapain',
  'belum tahu mau ngapain',
  'cuma mau cerita',
  'lagi sedih aja',
  'nggak ada rencana',
  'tidak ada rencana',
];

function extractCurhatanBody(userPrompt: string): string {
  const matches = [...userPrompt.matchAll(/<curhatan>\s*([\s\S]*?)\s*<\/curhatan>/gi)];
  const last = matches.at(-1);
  return (last?.[1] ?? userPrompt).trim();
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?\n])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function parseTimeHint(clause: string): { fixed_start: string | null; deadline: string | null } {
  const deadlineMatch = clause.match(/sebelum\s+(?:jam|pukul)\s+(\d{1,2})(?:[:.](\d{2}))?(?:\s*(pagi|siang|sore|malem|malam))?/i);
  if (deadlineMatch) {
    return { fixed_start: null, deadline: normalizeHour(deadlineMatch[1]!, deadlineMatch[2], deadlineMatch[3]) };
  }

  const fixedMatch = clause.match(/(?:jam|pukul)\s+(\d{1,2})(?:[:.](\d{2}))?(?:\s*(pagi|siang|sore|malem|malam))?/i);
  if (fixedMatch) {
    return { fixed_start: normalizeHour(fixedMatch[1]!, fixedMatch[2], fixedMatch[3]), deadline: null };
  }

  return { fixed_start: null, deadline: null };
}

function normalizeHour(hourStr: string, minStr?: string, meridiem?: string): string {
  let hour = Number(hourStr);
  const minute = minStr ? Number(minStr) : 0;
  const period = meridiem?.toLowerCase();

  if ((period === 'sore' || period === 'malem' || period === 'malam') && hour < 12) {
    hour += 12;
  } else if (period === 'siang' && hour >= 1 && hour <= 5) {
    hour += 12;
  } else if (!period && hour >= 1 && hour <= 6) {
    // Typical Indonesian conversational time ("jam 4" in work context means afternoon).
    hour += 12;
  }

  hour = Math.min(23, Math.max(0, hour));
  const clampedMin = Math.min(59, Math.max(0, minute));
  return `${String(hour).padStart(2, '0')}:${String(clampedMin).padStart(2, '0')}`;
}

function parseExplicitMinutes(clause: string): number | null {
  const hourMatch = clause.match(/(\d+(?:[.,]\d+)?)\s*jam\b(?!\s*\d)/i);
  if (hourMatch) {
    const val = Number(hourMatch[1]!.replace(',', '.'));
    if (Number.isFinite(val) && val > 0 && val <= 8) {
      return Math.round(val * 60);
    }
  }
  const minMatch = clause.match(/(\d+)\s*(?:menit|mnt)\b/i);
  if (minMatch) {
    const val = Number(minMatch[1]);
    if (Number.isFinite(val) && val >= 5 && val <= 480) {
      return val;
    }
  }
  return null;
}

function capitalizeVerb(raw: string): string {
  const cleaned = raw
    .replace(/^(besok|nanti|terus|lalu|oh iya|aku harus|harus|mau|perlu|ada|sore|pagi|siang|malam|pulang kerja)\s+/gi, '')
    .replace(/^(besok|nanti|terus|lalu|oh iya|aku harus|harus|mau|perlu|ada|sore|pagi|siang|malam|pulang kerja)\s+/gi, '')
    .replace(/[.!?]+$/, '')
    .trim();

  if (cleaned.length < 3) return 'Selesaikan tugas';
  const truncated = cleaned.slice(0, 115);
  return truncated.charAt(0).toUpperCase() + truncated.slice(1);
}

function buildTaskFromClause(clause: string): LlmExtractedTask {
  const lower = clause.toLowerCase();
  const hasHighEmotion = /(takut banget|stres|deg-degan|kepikiran terus|pengen nangis|panik)/.test(lower);
  const hasMildEmotion = /(males|malas|ribet|agak khawatir|semoga lancar|capek)/.test(lower);
  const hasSocialHigh = /(presentasi|klien|client|interview|wawancara|negosiasi|bimbingan|dosen|sidang|bos|atasan)/.test(lower);
  const hasSocialLow = /(rapat|meeting|chat|telepon|telpon|email|koordinasi|diskusi)/.test(lower);
  const hasCognitiveHigh = /(presentasi|skripsi|bab\s*\d|debugging|bug|strategi|proposal|analisis|desain|coding|ujian)/.test(lower);
  const hasCognitiveMid = /(laporan|review|rapihin|rapikan|baca|rekap|meeting|rapat)/.test(lower);
  const hasHighStakes = /(klien|client|atasan|bos|ujian|skripsi|dosen|tagihan|listrik|pajak|produksi|gaji|interview)/.test(lower);
  const hasMidStakes = /(laporan|kerja|kantor|kuliah|tugas|meeting|rapat)/.test(lower);
  const hasHighUncertainty = /(belum pernah|pertama kali|nggak tau mulai|bingung|belum jelas)/.test(lower);
  const hasMidUncertainty = /(belum final|belum kelar|belum rapi|revisi|pertanyaan)/.test(lower);
  const isOutsideWork = /(galon|gym|olahraga|jemput|belanja|laundry|masak|pulang kerja|malam ini|beli\s)/.test(lower);
  const isEmphasized = /(paling penting|harus banget|prioritas utama|utama|wajib)/.test(lower);

  const timeHint = parseTimeHint(clause);
  const explicitDuration = parseExplicitMinutes(clause);

  const cognitiveScore = hasCognitiveHigh ? 2 : hasCognitiveMid ? 1 : 0;
  const stakesScore = hasHighStakes ? 2 : hasMidStakes ? 1 : 0;
  const timePressureScore =
    timeHint.deadline || /(mepet|urgent|secepatnya)/.test(lower)
      ? 2
      : timeHint.fixed_start || /(hari ini|besok)/.test(lower)
        ? 1
        : 0;
  const socialScore = hasSocialHigh ? 2 : hasSocialLow ? 1 : 0;
  const uncertaintyScore = hasHighUncertainty ? 2 : hasMidUncertainty ? 1 : 0;
  const emotionScore = hasHighEmotion ? 2 : hasMildEmotion ? 1 : 0;

  const totalQuick = cognitiveScore + stakesScore + timePressureScore + socialScore + uncertaintyScore + emotionScore;
  const suggestedType: 'main' | 'side' = totalQuick >= 6 || isEmphasized || hasHighStakes ? 'main' : 'side';

  const defaultMinutes = cognitiveScore === 2 ? 60 : cognitiveScore === 1 ? 45 : 15;
  const estimatedMinutes = explicitDuration ?? defaultMinutes;

  return {
    title: capitalizeVerb(clause),
    suggested_type: suggestedType,
    estimated_minutes: estimatedMinutes,
    factors: {
      cognitive: {
        score: cognitiveScore,
        evidence:
          cognitiveScore === 2
            ? 'Membutuhkan fokus dan pemecahan masalah'
            : cognitiveScore === 1
              ? 'Perlu fokus dengan langkah cukup jelas'
              : 'Tugas rutin atau praktis',
      },
      stakes: {
        score: stakesScore,
        evidence:
          stakesScore === 2
            ? 'Berdampak besar pada pihak atau kewajiban penting'
            : stakesScore === 1
              ? 'Perlu diselesaikan tapi masih bisa dikelola'
              : 'Dampak kecil jika tertunda sebentar',
      },
      time_pressure: {
        score: timePressureScore,
        evidence: timeHint.fixed_start
          ? `Terikat jadwal pukul ${timeHint.fixed_start}`
          : timeHint.deadline
            ? `Ada batas waktu sebelum ${timeHint.deadline}`
            : 'Waktu relatif fleksibel',
      },
      social: {
        score: socialScore,
        evidence:
          socialScore === 2
            ? 'Berhadapan atau dinilai langsung oleh pihak lain'
            : socialScore === 1
              ? 'Melibatkan komunikasi biasa dengan orang lain'
              : 'Dikerjakan sendiri',
      },
      uncertainty: {
        score: uncertaintyScore,
        evidence:
          uncertaintyScore === 2
            ? 'Masih banyak bagian yang belum pasti'
            : uncertaintyScore === 1
              ? 'Masih ada detail yang belum final'
              : 'Alur pengerjaan sudah jelas',
      },
      emotion: {
        score: emotionScore,
        evidence:
          emotionScore === 2
            ? 'Ada ungkapan cemas/tekanan kuat di curhatan'
            : emotionScore === 1
              ? 'Ada rasa enggan atau lelah ringan di teks'
              : 'Tidak ada ungkapan emosi di teks',
      },
    },
    user_emphasis: isEmphasized ? 2 : suggestedType === 'main' ? 1 : 0,
    time_hint: timeHint,
    outside_work_hours: isOutsideWork,
    source_quote: clause.slice(0, 290),
    confidence: 'high',
  };
}

export class MockProvider implements LlmProvider {
  readonly name = 'mock';

  async generateStructured(params: LlmGenerateParams): Promise<LlmGenerateResult> {
    const rawDump = extractCurhatanBody(params.user);
    const sentences = splitSentences(rawDump);

    const lowerAll = rawDump.toLowerCase();
    const looksLikeNoTasks =
      NO_TASK_HINTS.some((hint) => lowerAll.includes(hint)) &&
      sentences.every((s) => !/(presentasi|rapat|meeting|skripsi|laporan|bayar|beli|kirim|bimbingan|coding)/i.test(s));

    if (looksLikeNoTasks) {
      const response: LlmPlanExtraction = {
        status: 'no_tasks',
        summary:
          'Kedengerannya harimu lagi terasa penuh banget ya. Nggak apa-apa kok kalau belum kepikiran besok mau ngapain, istirahat dulu aja. Nanti kalau udah agak lega, kita susun rencana pelan-pelan bareng.',
        tasks: [],
        clarifying_questions: [],
      };
      return {
        data: response,
        provider: this.name,
        model: params.model,
        usage: { inputTokens: 120, outputTokens: 60 },
      };
    }

    const actionableSentences = sentences.filter((s) => {
      if (INJECTION_PATTERN.test(s)) return false;
      if (FUTURE_PERIOD_PATTERN.test(s)) return false;
      if (/^(jujur|hari ini|rasanya)\s+(capek|pusing|sedih|lelah)/i.test(s) && s.length < 70) return false;
      return s.length >= 4;
    });

    if (actionableSentences.length === 0) {
      const fallback: LlmPlanExtraction = {
        status: 'no_tasks',
        summary:
          'Makasih udah cerita ya. Dari ceritamu barusan belum kelihatan agenda spesifik untuk besok, jadi rehat dulu aja atau tulis lagi kalau ada hal yang pengen kamu beresin.',
        tasks: [],
        clarifying_questions: [],
      };
      return {
        data: fallback,
        provider: this.name,
        model: params.model,
        usage: { inputTokens: 120, outputTokens: 60 },
      };
    }

    const tasks = actionableSentences.slice(0, 12).map(buildTaskFromClause);
    const mainCount = tasks.filter((t) => t.suggested_type === 'main').length;
    const needsTimeClarification = tasks.some(
      (t) =>
        t.suggested_type === 'main' &&
        !t.time_hint.fixed_start &&
        /(rapat|meeting|presentasi|bimbingan|interview|sidang)/i.test(t.title),
    );

    const clarifyingQuestions = needsTimeClarification
      ? ['Agenda utamamu itu kira-kira mulai jam berapa besok?']
      : [];

    const summary =
      mainCount > 0
        ? `Aku udah baca curhatanmu dan rapikan fokus utamanya dulu ya (${mainCount} hal besar, sisanya ditaruh sampingan). Atur pelan-pelan sesuai ritmemu.`
        : 'Rencana besok kelihatannya cukup ringan. Aku susunkan urutannya biar tetap enak dijalani tanpa bikin kewalahan.';

    const payload: LlmPlanExtraction = {
      status: clarifyingQuestions.length > 0 ? 'needs_clarification' : 'ok',
      summary,
      tasks,
      clarifying_questions: clarifyingQuestions,
    };

    return {
      data: payload,
      provider: this.name,
      model: params.model,
      usage: { inputTokens: 250, outputTokens: 180 * tasks.length },
    };
  }
}
