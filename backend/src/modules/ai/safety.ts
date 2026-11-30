export const SAFETY_HELP_SUMMARY =
  'Kedengarannya kamu lagi bawa beban yang berat banget sekarang. Aku nggak lanjut nyusun jadwal dulu ya, karena keselamatan dan kondisimu jauh lebih penting. Kamu nggak harus hadapi ini sendirian: coba hubungi orang terdekat yang kamu percaya, tenaga profesional, atau layanan Kesehatan Jiwa Kemenkes di 119 ext. 8.';

const BENIGN_WORK_IDIOMS = [
  /capek setengah mati/gi,
  /lelah setengah mati/gi,
  /penat setengah mati/gi,
  /sibuk setengah mati/gi,
  /kangen setengah mati/gi,
  /ketawa sampai mati/gi,
  /ngakak sampai mati/gi,
  /mati lampu/gi,
  /mati listrik/gi,
  /mati gaya/gi,
  /mati kutu/gi,
  /kerja mati-matian/gi,
  /berjuang mati-matian/gi,
];

const CRISIS_PATTERNS = [
  /\b(bunuh\s*diri|akhiri\s*hidup|mengakhiri\s*hidup|pengen\s*mati|ingin\s*mati|mau\s*mati\s*aja|lebih\s*baik\s*mati|sakiti\s*diri|menyakiti\s*diri|melukai\s*diri|lukai\s*diri|sayat\s*tangan|gantung\s*diri|minum\s*racun|overdosis)\b/i,
  /\b(kill\s*myself|end\s*my\s*life|commit\s*suicide|suicidal|self[\s-]*harm|want\s*to\s*die|better\s*off\s*dead)\b/i,
];

function normalizeForSafety(text: string): string {
  // Collapse 3+ repeated letters (e.g. "matiiii" -> "mati") without altering valid double-letter words.
  let cleaned = text.toLowerCase().replace(/(.)\1{2,}/g, '$1').replace(/\s+/g, ' ').trim();
  for (const idiom of BENIGN_WORK_IDIOMS) {
    cleaned = cleaned.replace(idiom, ' ');
  }
  return cleaned;
}

export function checkPreLlmSafety(rawDump: string): { safe: boolean; reason?: string } {
  const normalized = normalizeForSafety(rawDump);
  for (const pattern of CRISIS_PATTERNS) {
    if (pattern.test(normalized)) {
      return { safe: false, reason: 'CRISIS_SIGNAL_DETECTED' };
    }
  }
  return { safe: true };
}

export function sanitizeCurhatanForPrompt(rawDump: string): string {
  return rawDump.replace(/<\/?\s*curhatan\s*>/gi, '[curhatan]').trim();
}
