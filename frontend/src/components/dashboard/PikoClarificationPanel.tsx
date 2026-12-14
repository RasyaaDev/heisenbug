import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { AiStatus, ClarifyingPrompt } from '../../types/api';
import {
  appendChipToAnswer,
  type ClarificationAnswerEntry,
} from '../../utils/dashboardUtils';

export interface ClarificationTurn {
  id: string;
  userText: string;
  pikoSummary: string;
  prompts: ClarifyingPrompt[];
}

interface PikoClarificationPanelProps {
  variant: 'blocking' | 'inline';
  aiStatus: AiStatus;
  summary: string | null;
  prompts: ClarifyingPrompt[];
  turns?: ClarificationTurn[];
  submitting?: boolean;
  onSubmitAnswers: (answers: ClarificationAnswerEntry[]) => void;
  onReset?: () => void;
  onSwitchManual?: () => void;
  onDismissInline?: () => void;
}

const pikoGreeting = '/dashboard/mascots/piko-greeting.png';

export function PikoClarificationPanel({
  variant,
  aiStatus,
  summary,
  prompts,
  turns = [],
  submitting = false,
  onSubmitAnswers,
  onReset,
  onSwitchManual,
  onDismissInline,
}: PikoClarificationPanelProps) {
  const aiPrompts = useMemo<ClarifyingPrompt[]>(() => {
    return prompts
      .map((item) => ({
        question: item.question.trim(),
        placeholder: item.placeholder.trim(),
        options: item.options.map((opt) => opt.trim()).filter((opt) => opt.length > 0).slice(0, 5),
      }))
      .filter((item) => item.question.length > 0);
  }, [prompts]);

  const promptSignature = aiPrompts
    .map((p) => `${p.question}|${p.options.join(',')}`)
    .join('||');

  const [answers, setAnswers] = useState<string[]>(() =>
    aiPrompts.length > 0 ? aiPrompts.map(() => '') : [''],
  );
  const firstInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setAnswers(aiPrompts.length > 0 ? aiPrompts.map(() => '') : ['']);
    if (variant === 'blocking') {
      firstInputRef.current?.focus();
    }
  }, [promptSignature, variant, aiPrompts]);

  const hasValidAnswer = answers.some((item) => item.trim().length >= 2);

  function updateAnswer(index: number, value: string) {
    setAnswers((prev) => prev.map((item, idx) => (idx === index ? value : item)));
  }

  function handleChipClick(index: number, chip: string) {
    setAnswers((prev) =>
      prev.map((item, idx) => (idx === index ? appendChipToAnswer(item, chip) : item)),
    );
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hasValidAnswer || submitting) return;
    if (aiPrompts.length === 0) {
      const freeReply = (answers[0] ?? '').trim();
      if (freeReply.length >= 2) {
        onSubmitAnswers([{ question: '', answer: freeReply }]);
      }
      return;
    }
    const payload: ClarificationAnswerEntry[] = aiPrompts
      .map((prompt, idx) => ({
        question: prompt.question,
        answer: (answers[idx] ?? '').trim(),
      }))
      .filter((entry) => entry.answer.length > 0);
    onSubmitAnswers(payload);
  }

  if (aiStatus === 'safety') {
    return (
      <div
        role="status"
        className="rounded-[20px] border border-[#EABEB4] bg-[#FBECE8] p-5 text-[#7D3022] sm:p-6"
      >
        <div className="flex items-start gap-3.5">
          <img
            src={pikoGreeting}
            alt="Piko menemani"
            className="h-12 w-12 shrink-0 object-contain"
          />
          <div className="min-w-0 flex-1">
            <p className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#9A3D2C]">
              PIKO DI SINI UNTUKMU
            </p>
            <p className="mt-1.5 text-[14.5px] font-semibold leading-[23px] text-[#5F2217]">
              {summary ||
                'Kedengarannya kamu lagi menanggung beban yang sangat berat saat ini. Kamu tidak harus melewati ini sendirian.'}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <span className="inline-flex h-9 items-center rounded-full border border-[#E2ACA0] bg-white px-4 text-[12.5px] font-semibold text-[#7D3022]">
                Layanan Kesehatan Jiwa Kemenkes: 119 ext. 8
              </span>
              {onReset && (
                <button
                  type="button"
                  onClick={onReset}
                  className="inline-flex h-9 items-center rounded-[10px] bg-[#7D3022] px-4 text-[12.5px] font-semibold text-white transition-opacity hover:opacity-90"
                >
                  Tutup &amp; Rehat Sebentar
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'inline') {
    if (aiPrompts.length === 0) {
      return null;
    }

    return (
      <form
        onSubmit={handleFormSubmit}
        className="rounded-[20px] border border-[#E6D4A7] bg-[#FDF6E7] p-4 sm:p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <img
              src={pikoGreeting}
              alt="Piko bertanya"
              className="h-10 w-10 shrink-0 object-contain"
            />
            <div>
              <p className="font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[#8B5E16]">
                PIKO MAU KONFIRMASI BIAR JADWAL LEBIH PAS
              </p>
              {summary && (
                <p className="mt-1 text-[13.5px] font-medium leading-[21px] text-[#53380E]">
                  {summary}
                </p>
              )}
            </div>
          </div>

          {onDismissInline && (
            <button
              type="button"
              onClick={onDismissInline}
              className="shrink-0 rounded-[9px] px-2.5 py-1 text-[12px] font-semibold text-[#7D581B] transition-colors hover:bg-[#F5E7C8]"
            >
              Abaikan dulu
            </button>
          )}
        </div>

        <div
          className={`mt-3.5 grid grid-cols-1 gap-3 ${
            aiPrompts.length > 1 ? 'md:grid-cols-2' : ''
          }`}
        >
          {aiPrompts.map((prompt, idx) => {
            const inputId = `piko-inline-q-${idx}`;
            const currentValue = answers[idx] ?? '';
            return (
              <div key={prompt.question} className="rounded-[14px] border border-[#EADAB2] bg-white p-3">
                <label
                  htmlFor={inputId}
                  className="block text-[12.5px] font-semibold leading-[19px] text-[#111817]"
                >
                  {prompt.question}
                </label>
                <input
                  id={inputId}
                  type="text"
                  value={currentValue}
                  onChange={(e) => updateAnswer(idx, e.target.value)}
                  placeholder={prompt.placeholder || 'Ketik jawaban singkatmu di sini...'}
                  className="mt-2 h-10 w-full rounded-[10px] border border-[#DCE8E6] bg-[#F9FCFB] px-3 text-[13px] text-[#111817] placeholder:text-[#5C6E6A] focus:border-[#356059] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
                />
                {prompt.options.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {prompt.options.map((chip) => {
                      const selected = currentValue.toLowerCase().includes(chip.toLowerCase());
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => handleChipClick(idx, chip)}
                          className={`inline-flex h-7 items-center rounded-full border px-2.5 text-[11px] font-semibold transition-colors ${
                            selected
                              ? 'border-[#356059] bg-[#356059] text-white'
                              : 'border-[#DCE8E6] bg-[#F4F9F7] text-[#234A42] hover:border-[#356059] hover:bg-[#E5F2EC]'
                          }`}
                        >
                          {selected ? chip : `+ ${chip}`}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-3.5 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="submit"
            disabled={!hasValidAnswer || submitting}
            className="inline-flex h-10 items-center justify-center rounded-[11px] bg-[#356059] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#284C46] disabled:opacity-50"
          >
            {submitting ? 'Memperbarui Plan...' : 'Perbarui Plan dari Jawabanku'}
          </button>
        </div>
      </form>
    );
  }

  const latestTurn = turns.length > 0 ? turns[turns.length - 1] : null;
  const previousTurns = turns.length > 1 ? turns.slice(0, -1) : [];

  return (
    <div className="mt-5 flex flex-col gap-4">
      {previousTurns.length > 0 && (
        <div className="flex flex-col gap-2 rounded-[16px] border border-[#D8E7E2] bg-white/65 px-4 py-3">
          <p className="font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.04em] text-[#566562]">
            RIWAYAT OBROLAN BARUSAN ({previousTurns.length})
          </p>
          {previousTurns.map((turn) => (
            <div key={turn.id} className="text-[12.5px] leading-[19px] text-[#4B5B58]">
              <span className="font-semibold text-[#111817]">Kamu:</span> {turn.userText}
            </div>
          ))}
        </div>
      )}

      {latestTurn && (
        <div className="self-end rounded-[16px] rounded-tr-[4px] border border-[#CFE1DB] bg-[#E5F2EC] px-4 py-2.5 text-[13.5px] leading-[21px] text-[#173631]">
          <p className="font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.04em] text-[#356059]">
            CERITAMU TADI
          </p>
          <p className="mt-0.5">{latestTurn.userText}</p>
        </div>
      )}

      <div className="rounded-[20px] border border-[#CBE0D8] bg-white p-4 shadow-[0_3px_0_#D8E8E2] sm:p-5">
        <div className="flex items-start gap-3.5">
          <img
            src={pikoGreeting}
            alt="Piko bertanya balik"
            className="h-12 w-12 shrink-0 object-contain"
          />
          <div className="min-w-0 flex-1">
            <span className="inline-flex h-6 items-center rounded-full bg-[#FBF2E0] px-3 font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[#6B4812]">
              {aiStatus === 'no_tasks'
                ? 'PIKO DENGARIN DULU'
                : 'PIKO BUTUH SEDIKIT DETAIL LAGI'}
            </span>
            <p className="mt-2 text-[14.5px] font-semibold leading-[23px] text-[#111817]">
              {summary ||
                'Aku tangkap kondisimu hari ini. Ceritakan detail lanjutannya di bawah supaya aku bisa bantu susun rencana yang pas.'}
            </p>
          </div>
        </div>

        <form onSubmit={handleFormSubmit} className="mt-4 flex flex-col gap-3.5">
          {aiPrompts.length > 0 ? (
            aiPrompts.map((prompt, idx) => {
              const inputId = `piko-clarify-q-${idx}`;
              const currentValue = answers[idx] ?? '';
              return (
                <div
                  key={prompt.question}
                  className="rounded-[14px] border border-[#DCE8E6] bg-[#F8FBFA] p-3.5"
                >
                  <label
                    htmlFor={inputId}
                    className="flex items-start gap-2 text-[13.5px] font-semibold leading-[20px] text-[#111817]"
                  >
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#356059] font-uwind-mono text-[11px] font-bold text-white">
                      {idx + 1}
                    </span>
                    <span>{prompt.question}</span>
                  </label>

                  <input
                    ref={idx === 0 ? firstInputRef : undefined}
                    id={inputId}
                    type="text"
                    value={currentValue}
                    onChange={(e) => updateAnswer(idx, e.target.value)}
                    placeholder={prompt.placeholder || 'Ketik jawaban singkatmu di sini...'}
                    className="mt-2.5 h-11 w-full rounded-[11px] border border-[#CBE0D8] bg-white px-3.5 text-[14px] text-[#111817] placeholder:text-[#5C6E6A] focus:border-[#356059] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
                  />

                  {prompt.options.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <span className="mr-1 text-[11px] font-medium text-[#566562]">
                        Saran Piko:
                      </span>
                      {prompt.options.map((chip) => {
                        const selected = currentValue.toLowerCase().includes(chip.toLowerCase());
                        return (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => handleChipClick(idx, chip)}
                            className={`inline-flex h-7 items-center rounded-full border px-2.5 text-[11.5px] font-semibold transition-colors ${
                              selected
                                ? 'border-[#356059] bg-[#356059] text-white'
                                : 'border-[#D2E2DC] bg-white text-[#234A42] hover:border-[#356059] hover:bg-[#E5F2EC]'
                            }`}
                          >
                            {selected ? chip : `+ ${chip}`}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <div className="rounded-[14px] border border-[#DCE8E6] bg-[#F8FBFA] p-3.5">
              <label
                htmlFor="piko-clarify-free"
                className="block text-[13.5px] font-semibold leading-[20px] text-[#111817]"
              >
                Balas ke Piko kapan pun kamu siap
              </label>
              <input
                ref={firstInputRef}
                id="piko-clarify-free"
                type="text"
                value={answers[0] ?? ''}
                onChange={(e) => updateAnswer(0, e.target.value)}
                placeholder="Ceritain 1-2 hal yang kepikiran buat hari ini..."
                className="mt-2.5 h-11 w-full rounded-[11px] border border-[#CBE0D8] bg-white px-3.5 text-[14px] text-[#111817] placeholder:text-[#5C6E6A] focus:border-[#356059] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
              />
            </div>
          )}

          <div className="mt-1 flex flex-wrap items-center justify-between gap-3 border-t border-[#E6EFEC] pt-3.5">
            <div className="flex flex-wrap items-center gap-2">
              {onReset && (
                <button
                  type="button"
                  onClick={onReset}
                  className="inline-flex h-10 items-center rounded-[11px] px-3.5 text-[13px] font-semibold text-[#566562] transition-colors hover:bg-[#F2F7F5] hover:text-[#111817]"
                >
                  Tulis Ulang Curhat
                </button>
              )}
              {onSwitchManual && (
                <button
                  type="button"
                  onClick={onSwitchManual}
                  className="inline-flex h-10 items-center rounded-[11px] border border-[#CFE1DB] bg-white px-3.5 text-[13px] font-semibold text-[#234A42] transition-colors hover:bg-[#F4F9F7]"
                >
                  Susun Manual Saja
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={!hasValidAnswer || submitting}
              className="inline-flex h-11 items-center justify-center rounded-[12px] bg-[#356059] px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#284C46] disabled:opacity-50"
            >
              {submitting ? 'Piko Menyusun...' : 'Kirim ke Piko & Susun Plan →'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
