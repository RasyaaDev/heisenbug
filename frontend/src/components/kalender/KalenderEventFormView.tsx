import type { FormEvent } from 'react';
import type { MentalLoadLevel } from '../../types/api';
import type { CalendarCategoryId } from '../../utils/kalenderStorage';

export interface KalenderEventFormState {
  id?: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  category: CalendarCategoryId;
  mentalLoad: MentalLoadLevel;
  note: string;
}

interface KalenderEventFormViewProps {
  mode: 'add' | 'edit';
  form: KalenderEventFormState;
  errorMessage: string | null;
  onChange: (patch: Partial<KalenderEventFormState>) => void;
  onSubmit: () => void;
  onCancel: () => void;
  onDelete?: () => void;
}

const CATEGORY_OPTIONS: Array<{
  id: CalendarCategoryId;
  label: string;
  activeBg: string;
  activeBorder: string;
  activeText: string;
  idleBg: string;
  idleText: string;
}> = [
  {
    id: 'fokus',
    label: 'Fokus & Tugas',
    activeBg: '#E4F2EC',
    activeBorder: '#2F5952',
    activeText: '#234A42',
    idleBg: '#EEF6F2',
    idleText: '#2E564F',
  },
  {
    id: 'meeting',
    label: 'Kerja & Meeting',
    activeBg: '#FBF2DE',
    activeBorder: '#D59C43',
    activeText: '#7A5216',
    idleBg: '#FAF4E7',
    idleText: '#7A5216',
  },
  {
    id: 'rehat',
    label: 'Istirahat & Rehat',
    activeBg: '#E3F2F8',
    activeBorder: '#3B7F97',
    activeText: '#1B4F61',
    idleBg: '#ECF6FA',
    idleText: '#1B576C',
  },
  {
    id: 'care',
    label: 'Sesi Care (Privat)',
    activeBg: '#E4F2EE',
    activeBorder: '#2F5952',
    activeText: '#234A42',
    idleBg: '#EDF5F3',
    idleText: '#2F5952',
  },
];

const LOAD_OPTIONS: Array<{ value: MentalLoadLevel; label: string }> = [
  { value: 1, label: '1 · Santai' },
  { value: 2, label: '2 · Ringan' },
  { value: 3, label: '3 · Sedang' },
  { value: 4, label: '4 · Berat' },
  { value: 5, label: '5 · Sangat Berat' },
];

export function KalenderEventFormView({
  mode,
  form,
  errorMessage,
  onChange,
  onSubmit,
  onCancel,
  onDelete,
}: KalenderEventFormViewProps) {
  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    onSubmit();
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4">
      <div className="flex items-center justify-between rounded-[18px] border border-[#E5EEEC] bg-white px-5 py-3.5">
        <h1 className="text-[18px] font-bold tracking-[-0.01em] text-[#111817]">
          {mode === 'edit' ? 'Edit Acara' : 'Tambah Acara'}
        </h1>
      </div>

      <form
        onSubmit={handleFormSubmit}
        className="flex flex-col gap-5 rounded-[22px] border border-[#E5EEEC] bg-white p-5 sm:p-6"
      >
        <div>
          <label
            htmlFor="kalender-event-title"
            className="block text-[13px] font-bold text-[#111817]"
          >
            Judul Acara
          </label>
          <input
            id="kalender-event-title"
            type="text"
            maxLength={120}
            value={form.title}
            onChange={(e) => onChange({ title: e.target.value })}
            placeholder="Misal: Review Kontrak Klien atau Fokus Laporan Kuartal"
            className="mt-2 h-12 w-full rounded-[12px] border border-[#8DA5A0] bg-white px-4 text-[14.5px] font-medium text-[#111817] placeholder:text-[#7A8A87] focus:border-[#2F5952] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1.5fr_1fr_1fr]">
          <div>
            <label
              htmlFor="kalender-event-date"
              className="block text-[13px] font-bold text-[#111817]"
            >
              Tanggal
            </label>
            <input
              id="kalender-event-date"
              type="date"
              value={form.date}
              onChange={(e) => onChange({ date: e.target.value })}
              className="mt-2 h-11 w-full rounded-[12px] border border-[#DDE7E4] bg-[#F7FAF9] px-3.5 text-[14px] font-medium text-[#111817] focus:border-[#2F5952] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="kalender-event-start"
              className="block text-[13px] font-bold text-[#111817]"
            >
              Jam Mulai
            </label>
            <input
              id="kalender-event-start"
              type="time"
              value={form.startTime}
              onChange={(e) => onChange({ startTime: e.target.value })}
              className="mt-2 h-11 w-full rounded-[12px] border border-[#DDE7E4] bg-[#F7FAF9] px-3.5 font-uwind-mono text-[13.5px] font-semibold text-[#111817] focus:border-[#2F5952] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="kalender-event-end"
              className="block text-[13px] font-bold text-[#111817]"
            >
              Jam Selesai
            </label>
            <input
              id="kalender-event-end"
              type="time"
              value={form.endTime}
              onChange={(e) => onChange({ endTime: e.target.value })}
              className="mt-2 h-11 w-full rounded-[12px] border border-[#DDE7E4] bg-[#F7FAF9] px-3.5 font-uwind-mono text-[13.5px] font-semibold text-[#111817] focus:border-[#2F5952] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <p className="text-[13px] font-bold text-[#111817]">Kategori Acara</p>
          <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {CATEGORY_OPTIONS.map((opt) => {
              const active = form.category === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChange({ category: opt.id })}
                  style={{
                    backgroundColor: active ? opt.activeBg : opt.idleBg,
                    borderColor: active ? opt.activeBorder : 'transparent',
                    color: active ? opt.activeText : opt.idleText,
                  }}
                  className="flex h-11 items-center justify-center rounded-[12px] border-[1.5px] px-3 text-[12.5px] font-bold transition-colors"
                >
                  {opt.label}
                  {active ? ' · Dipilih' : ''}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-[13px] font-bold text-[#111817]">
            Estimasi Beban Mental (1 sampai 5)
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {LOAD_OPTIONS.map((opt) => {
              const active = form.mentalLoad === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChange({ mentalLoad: opt.value })}
                  className={`flex h-11 items-center justify-center rounded-[12px] border-[1.5px] px-2 text-[12.5px] font-semibold transition-colors ${
                    active
                      ? 'border-[#D59C43] bg-[#FBF2DE] font-bold text-[#7A5216]'
                      : 'border-transparent bg-[#F5F8F7] text-[#4B5B58] hover:bg-[#ECF3F0]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label
            htmlFor="kalender-event-note"
            className="block text-[13px] font-bold text-[#111817]"
          >
            Catatan Singkat (Opsional)
          </label>
          <textarea
            id="kalender-event-note"
            rows={5}
            maxLength={500}
            value={form.note}
            onChange={(e) => onChange({ note: e.target.value })}
            placeholder="Tulis persiapan singkat atau poin penting sebelum acara dimulai..."
            className="mt-2 w-full resize-none rounded-[14px] border border-[#E5EEEC] bg-[#F7FAF9] p-4 text-[13.5px] leading-[21px] text-[#111817] placeholder:text-[#7A8A87] focus:border-[#2F5952] focus:bg-white focus:outline-none"
          />
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-[12px] border border-[#EABEB4] bg-[#FBECE8] px-4 py-2.5 text-[13px] font-medium text-[#7D3022]"
          >
            {errorMessage}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div>
            {mode === 'edit' && onDelete && (
              <button
                type="button"
                onClick={onDelete}
                className="inline-flex h-11 items-center justify-center rounded-[12px] bg-[#FBECE8] px-5 text-[13.5px] font-bold text-[#8E3522] transition-colors hover:bg-[#F7DDD6]"
              >
                Hapus Acara
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex h-11 items-center justify-center rounded-[12px] bg-[#F5F8F7] px-5 text-[13.5px] font-semibold text-[#111817] transition-colors hover:bg-[#E8F0EE]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex h-11 items-center justify-center rounded-[12px] bg-[#2F5952] px-6 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#244741]"
            >
              Simpan Acara
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
