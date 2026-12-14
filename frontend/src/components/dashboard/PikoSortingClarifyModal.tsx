import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { DailyPlan } from '../../types/api';
import {
  appendChipToAnswer,
  normalizeClarifyingPrompts,
  planHasTasks,
  type ClarificationAnswerEntry,
} from '../../utils/dashboardUtils';

interface PikoSortingClarifyPanelProps {
  plan: DailyPlan;
  submitting: boolean;
  onSubmitAnswers: (answers: ClarificationAnswerEntry[]) => void;
  onUseTentativePlan: () => void;
  onCancelToCurhat: () => void;
}

const pikoGreeting = '/dashboard/mascots/piko-greeting.png';

export function PikoSortingClarifyPanel({
  plan,
  submitting,
  onSubmitAnswers,
  onUseTentativePlan,
  onCancelToCurhat,
}: PikoSortingClarifyPanelProps) {
  const prompts = useMemo(() => normalizeClarifyingPrompts(plan), [plan]);
  const promptSignature = prompts.map((p) => `${p.question}|${p.options.join(',')}`).join('||');
  const [answers, setAnswers] = useState<string[]>(() =>
    prompts.length > 0 ? prompts.map(() => '') : [''],
  );
  const firstInputRef = useRef<HTMLInputElement>(null);

  const hasTentativePlan = planHasTasks(plan);

  useEffect(() => {
    setAnswers(prompts.length > 0 ? prompts.map(() => '') : ['']);
    const timer = window.setTimeout(() => {
      firstInputRef.current?.focus();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [plan.id, promptSignature]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || submitting) return;
      if (hasTentativePlan) {
        onUseTentativePlan();
      } else {
        onCancelToCurhat();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [submitting, hasTentativePlan, onUseTentativePlan, onCancelToCurhat]);

  if (prompts.length === 0) {
    return null;
  }

  const hasValidAnswer = answers.some((item) => item.trim().length >= 2);

  function updateAnswer(index: number, value: string) {
    setAnswers((prev) => prev.map((item, idx) => (idx === index ? value : item)));
  }

  function handleChipClick(index: number, chip: string) {
    setAnswers((prev) =>
      prev.map((item, idx) => (idx === index ? appendChipToAnswer(item, chip) : item)),
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hasValidAnswer || submitting) return;
    const payload: ClarificationAnswerEntry[] = prompts
      .map((prompt, idx) => ({
        question: prompt.question,
        answer: (answers[idx] ?? '').trim(),
      }))
      .filter((entry) => entry.answer.length > 0);
    onSubmitAnswers(payload);
  }

  return (
    <aside
      aria-label="Pertanyaan singkat dari Piko"
      className="flex h-full flex-col justify-between rounded-[20px] border border-[#CFE2DB] bg-white p-5 shadow-[0_14px_38px_rgba(23,54,48,0.08)]"
    >
      <div>
        <div className="flex items-center gap-3 border-b border-[#EDF3F1] pb-3.5">
          <img
            src={pikoGreeting}
            alt="Piko bertanya"
            className="h-9 w-9 shrink-0 object-contain"
          />
          <div className="min-w-0">
            <h2 className="text-[15px] font-bold leading-[20px] text-[#111817]">
              Lengkapi {prompts.length} detail ini dulu ya
            </h2>
            <p className="mt-0.5 text-[12px] leading-[17px] text-[#566562]">
              Isi singkat atau klik pilihan cepat agar jadwalmu langsung pas.
            </p>
          </div>
        </div>

        <form id="piko-sorting-clarify-form" onSubmit={handleSubmit} className="mt-3.5 space-y-4">
          {prompts.map((prompt, idx) => {
            const inputId = `sorting-clarify-q-${idx}`;
            const currentValue = answers[idx] ?? '';
            return (
              <div
                key={prompt.question}
                className={idx > 0 ? 'border-t border-[#EDF3F1] pt-3.5' : undefined}
              >
                <label
                  htmlFor={inputId}
                  className="flex items-start gap-2 text-[13px] font-bold leading-[19px] text-[#111817]"
                >
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] bg-[#E5F2EC] font-uwind-mono text-[11px] font-bold text-[#234A42]">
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
                  placeholder={prompt.placeholder || 'Ketik jawaban singkat...'}
                  className="mt-2 h-10 w-full rounded-[8px] border border-[#CBE0D8] bg-[#F8FBFA] px-3 text-[13px] text-[#111817] placeholder:text-[#5C6E6A] focus:border-[#2F5952] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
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
                          className={`inline-flex h-7 items-center rounded-[6px] border px-2 text-[11px] font-semibold transition-colors ${
                            selected
                              ? 'border-[#2F5952] bg-[#2F5952] text-white'
                              : 'border-[#DCE8E6] bg-[#F5F9F7] text-[#234A42] hover:border-[#2F5952] hover:bg-[#E5F2EC]'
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
        </form>
      </div>

      <div className="mt-5 flex items-center gap-2 border-t border-[#EDF3F1] pt-3.5">
        {hasTentativePlan ? (
          <button
            type="button"
            disabled={submitting}
            onClick={onUseTentativePlan}
            className="inline-flex h-10 items-center rounded-[8px] px-3 text-[12.5px] font-semibold text-[#566562] transition-colors hover:bg-[#F2F7F5] hover:text-[#111817]"
          >
            Lewati
          </button>
        ) : (
          <button
            type="button"
            disabled={submitting}
            onClick={onCancelToCurhat}
            className="inline-flex h-10 items-center rounded-[8px] px-3 text-[12.5px] font-semibold text-[#566562] transition-colors hover:bg-[#F2F7F5] hover:text-[#111817]"
          >
            Ubah Curhat
          </button>
        )}

        <button
          type="submit"
          form="piko-sorting-clarify-form"
          disabled={!hasValidAnswer || submitting}
          className="inline-flex h-10 flex-1 items-center justify-center rounded-[8px] bg-[#2F5952] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#244741] disabled:opacity-45"
        >
          {submitting ? 'Melanjutkan...' : 'Lanjut Susun'}
        </button>
      </div>
    </aside>
  );
}
