import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { BrainDumpNote, BrainDumpTag } from '../../utils/timerStorage';

interface QuickNotesDrawerProps {
  open: boolean;
  dark: boolean;
  notes: BrainDumpNote[];
  canPromoteToPlan: boolean;
  promotingNoteId: string | null;
  onClose: () => void;
  onAddNote: (text: string, tag: BrainDumpTag) => void;
  onDeleteNote: (noteId: string) => void;
  onPromoteNote: (note: BrainDumpNote) => Promise<void>;
}

const TAG_OPTIONS: readonly BrainDumpTag[] = ['Ide', 'Kerja', 'Pribadi'];

export function QuickNotesDrawer({
  open,
  dark,
  notes,
  canPromoteToPlan,
  promotingNoteId,
  onClose,
  onAddNote,
  onDeleteNote,
  onPromoteNote,
}: QuickNotesDrawerProps) {
  const [draft, setDraft] = useState('');
  const [selectedTag, setSelectedTag] = useState<BrainDumpTag>('Ide');

  useEffect(() => {
    if (!open) return;
    function handleKey(e: globalThis.KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);
  function submitDraft() {
    const cleaned = draft.trim();
    if (!cleaned) return;
    onAddNote(cleaned, selectedTag);
    setDraft('');
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    submitDraft();
  }

  function handleTextareaKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      submitDraft();
    }
  }

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px] transition-opacity duration-300 lg:hidden ${
          open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      <div
        aria-hidden={!open}
        className={`fixed inset-y-3 right-3 z-50 w-[calc(100%-24px)] max-w-[368px] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:static lg:inset-auto lg:z-auto lg:my-4 lg:h-[calc(var(--uwind-viewport-h)-32px)] lg:max-w-none lg:shrink-0 lg:overflow-hidden ${
          open
            ? 'visible translate-x-0 opacity-100 lg:mr-4 lg:w-[356px] xl:w-[380px]'
            : 'invisible pointer-events-none translate-x-[108%] opacity-0 lg:mr-0 lg:w-0 lg:translate-x-0'
        }`}
      >
        <aside
          aria-label="Catatan Cepat"
          className={`flex h-full w-full flex-col rounded-[22px] border p-5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:w-[356px] xl:w-[380px] ${
            open ? 'lg:translate-x-0' : 'lg:translate-x-5'
          } ${
            dark
              ? 'border-[#273E39] bg-[#1A2C28] text-[#EDF4F2] shadow-[0_18px_48px_rgba(0,0,0,0.38)]'
              : 'border-[#DCEAE4] bg-[#F8FBFA] text-[#111817] shadow-[0_12px_36px_rgba(17,24,23,0.08)]'
          }`}
        >
          <div
            className={`flex items-start justify-between gap-3 border-b pb-4 ${
              dark ? 'border-[#263C37]' : 'border-[#E3EFEA]'
            }`}
          >
            <div>
              <h2 className="text-[16px] font-bold leading-[22px]">Catatan Cepat</h2>
              <p className={`mt-0.5 text-[12px] ${dark ? 'text-[#84A39B]' : 'text-[#5E746E]'}`}>
                Disimpan aman · timer tetap jalan
              </p>
            </div>
            <button
              type="button"
              tabIndex={open ? 0 : -1}
              aria-label="Tutup panel catatan"
              onClick={onClose}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full border text-[16px] leading-none transition-all active:scale-90 ${
                dark
                  ? 'border-[#2C4540] bg-[#213632] text-[#C5DBD4] hover:bg-[#2A433E] hover:text-white'
                  : 'border-[#DCEAE4] bg-white text-[#4A615B] hover:bg-[#EEF6F2] hover:text-[#111817]'
              }`}
            >
              ×
            </button>
          </div>

          <div className="mt-4 flex flex-1 flex-col gap-3 overflow-y-auto pr-1">
            {notes.length === 0 ? (
              <div
                className={`my-auto rounded-[16px] border border-dashed px-5 py-8 text-center ${
                  dark
                    ? 'border-[#2B433E] bg-[#162623]/60 text-[#86A49C]'
                    : 'border-[#D4E6DF] bg-white/80 text-[#60756F]'
                }`}
              >
                <p className="text-[13px] font-semibold">Belum ada catatan hari ini</p>
                <p className="mt-1 text-[12px] leading-[18px] opacity-85">
                  Tulis pikiran yang melintas di bawah biar kepalamu tetap tenang saat fokus.
                </p>
              </div>
            ) : (
              notes.map((note) => (
                <article
                  key={note.id}
                  className={`uwind-note-in group rounded-[16px] border p-3.5 transition-colors ${
                    dark
                      ? 'border-[#2A423D] bg-[#213632]'
                      : 'border-[#E3EFEA] bg-white shadow-[0_2px_8px_rgba(17,24,23,0.03)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-uwind-mono text-[11px] font-medium ${
                          dark ? 'text-[#87A59D]' : 'text-[#6A817B]'
                        }`}
                      >
                        {note.timeLabel}
                      </span>
                      <span
                        className={`inline-flex h-5 items-center rounded-full px-2.5 text-[10.5px] font-semibold ${
                          dark
                            ? 'bg-[#172824] text-[#C8DFD8]'
                            : 'bg-[#E9F3EE] text-[#285149]'
                        }`}
                      >
                        {note.tag}
                      </span>
                    </div>

                    <button
                      type="button"
                      tabIndex={open ? 0 : -1}
                      aria-label="Hapus catatan"
                      onClick={() => onDeleteNote(note.id)}
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-[14px] opacity-75 transition-opacity focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 ${
                        dark
                          ? 'text-[#83A199] hover:bg-[#182A26] hover:text-white'
                          : 'text-[#6A817B] hover:bg-[#EEF5F2] hover:text-[#111817]'
                      }`}
                    >
                      ×
                    </button>
                  </div>

                  <p
                    className={`mt-2 whitespace-pre-wrap text-[13px] leading-[19.5px] ${
                      dark ? 'text-[#E6F1ED]' : 'text-[#182623]'
                    }`}
                  >
                    {note.text}
                  </p>

                  {canPromoteToPlan && (
                    <button
                      type="button"
                      tabIndex={open ? 0 : -1}
                      disabled={note.promoted || promotingNoteId === note.id}
                      onClick={() => void onPromoteNote(note)}
                      className={`mt-2.5 inline-flex items-center gap-1 text-[11.5px] font-semibold transition-colors disabled:opacity-55 ${
                        dark
                          ? 'text-[#80BA9F] hover:text-[#A4D4BE]'
                          : 'text-[#356059] hover:text-[#234A42]'
                      }`}
                    >
                      {note.promoted
                        ? '✓ Sudah masuk tugas sampingan'
                        : promotingNoteId === note.id
                          ? 'Menambahkan...'
                          : 'Jadikan tugas sampingan'}
                    </button>
                  )}
                </article>
              ))
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            className={`mt-4 rounded-[16px] border p-3.5 ${
              dark
                ? 'border-[#253C37] bg-[#142320]'
                : 'border-[#DCEAE4] bg-white shadow-[0_2px_10px_rgba(17,24,23,0.03)]'
            }`}
          >
            <textarea
              tabIndex={open ? 0 : -1}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleTextareaKeyDown}
              rows={2}
              placeholder="Tulis pikiran yang melintas tanpa lupa..."
              className={`w-full resize-none rounded-[8px] bg-transparent text-[13px] leading-[19px] focus:outline-none focus-visible:ring-2 ${
                dark
                  ? 'text-[#EDF4F2] placeholder:text-[#89A89F] focus-visible:ring-[#7AB399]/60'
                  : 'text-[#111817] placeholder:text-[#5C6E6A] focus-visible:ring-[#356059]/40'
              }`}
            />

            <div className="mt-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {TAG_OPTIONS.map((tag) => {
                  const active = selectedTag === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      tabIndex={open ? 0 : -1}
                      onClick={() => setSelectedTag(tag)}
                      className={`inline-flex h-7 items-center rounded-full px-3 text-[11.5px] font-semibold transition-all active:scale-95 ${
                        active
                          ? dark
                            ? 'bg-[#29443E] text-[#EDF4F2]'
                            : 'bg-[#E3F1EA] text-[#1D443C]'
                          : dark
                            ? 'bg-[#1B2F2B] text-[#83A199] hover:text-[#DCEBE6]'
                            : 'bg-[#F4F8F6] text-[#5F756F] hover:text-[#111817]'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>

              <button
                type="submit"
                tabIndex={open ? 0 : -1}
                disabled={draft.trim().length === 0}
                className={`inline-flex h-8 items-center justify-center rounded-[10px] px-4 text-[12px] font-bold transition-all active:scale-95 disabled:opacity-45 ${
                  dark
                    ? 'bg-[#7EB59B] text-[#132420] hover:opacity-95'
                    : 'bg-[#356059] text-white hover:opacity-95'
                }`}
              >
                Simpan
              </button>
            </div>
          </form>
        </aside>
      </div>
    </>
  );
}
