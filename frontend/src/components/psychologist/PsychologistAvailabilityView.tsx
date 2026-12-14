import { useEffect, useState } from 'react';
import type {
  CareSessionFormat,
  PsychologistProfileDto,
  UpdatePsychologistProfilePayload,
} from '../../types/api';
import { getTimezoneShortLabel } from '../../utils/onboardingUtils';
import {
  PRACTICE_DAY_OPTIONS,
  PRACTICE_SLOT_PRESETS,
  addFiftyMinutes,
} from './psychologistHelpers';

interface PsychologistAvailabilityViewProps {
  profile: PsychologistProfileDto;
  timezone: string;
  saving: boolean;
  onSave: (payload: UpdatePsychologistProfilePayload) => Promise<void>;
}

export function PsychologistAvailabilityView({
  profile,
  timezone,
  saving,
  onSave,
}: PsychologistAvailabilityViewProps) {
  const tzLabel = getTimezoneShortLabel(timezone);
  const [accepting, setAccepting] = useState(profile.is_accepting_bookings);
  const [days, setDays] = useState<number[]>(profile.availability.days);
  const [slots, setSlots] = useState<string[]>(profile.availability.slots);
  const [formats, setFormats] = useState<CareSessionFormat[]>(profile.formats);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setAccepting(profile.is_accepting_bookings);
    setDays(profile.availability.days);
    setSlots(profile.availability.slots);
    setFormats(profile.formats);
  }, [profile]);

  function toggleDay(dayId: number) {
    setLocalError(null);
    setDays((prev) =>
      prev.includes(dayId)
        ? prev.length > 1
          ? prev.filter((d) => d !== dayId)
          : prev
        : [...prev, dayId].sort((a, b) => a - b),
    );
  }

  function toggleSlot(slot: string) {
    setLocalError(null);
    setSlots((prev) =>
      prev.includes(slot)
        ? prev.length > 1
          ? prev.filter((s) => s !== slot)
          : prev
        : [...prev, slot].sort(),
    );
  }

  function toggleFormat(fmt: CareSessionFormat) {
    setLocalError(null);
    setFormats((prev) =>
      prev.includes(fmt)
        ? prev.length > 1
          ? prev.filter((f) => f !== fmt)
          : prev
        : [...prev, fmt],
    );
  }

  async function handleSave() {
    if (days.length === 0 || slots.length === 0 || formats.length === 0) {
      setLocalError('Pilih minimal 1 hari praktik, 1 slot jam, dan 1 format konseling.');
      return;
    }
    setLocalError(null);
    await onSave({
      is_accepting_bookings: accepting,
      formats,
      availability: { days, slots },
    });
  }

  const weeklyCapacity = days.length * slots.length;

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_300px]">
      <section className="divide-y divide-[#EDF1F5] overflow-hidden rounded-[20px] border border-[#E2E8EE] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
          <div>
            <h2 className="text-[15px] font-bold text-[#0F1B26]">Status penerimaan booking</h2>
            <p className="mt-0.5 text-[12.5px] text-[#566778]">
              Matikan sementara jika kamu sedang cuti atau kuota sesi pekan ini sudah penuh.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={accepting}
            onClick={() => setAccepting((prev) => !prev)}
            className={`inline-flex h-10 items-center gap-2 rounded-[8px] border px-3.5 text-[12.5px] font-semibold transition-colors ${
              accepting
                ? 'border-[#B9DCD0] bg-[#E8F5EF] text-[#1D5A44]'
                : 'border-[#CBD5DF] bg-[#F1F5F8] text-[#566778]'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${accepting ? 'bg-[#247A5B]' : 'bg-[#94A3B8]'}`}
            />
            <span>{accepting ? 'Aktif Menerima Booking' : 'Sedang Dijeda'}</span>
          </button>
        </div>

        <div className="p-5 sm:p-6">
          <h2 className="text-[15px] font-bold text-[#0F1B26]">Hari praktik aktif</h2>
          <p className="mt-0.5 text-[12.5px] text-[#566778]">
            Pilih hari dalam sepekan yang tersedia untuk sesi konseling 50 menit.
          </p>
          <div className="mt-3.5 grid grid-cols-4 gap-2 sm:grid-cols-7">
            {PRACTICE_DAY_OPTIONS.map((day) => {
              const active = days.includes(day.id);
              return (
                <button
                  key={day.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleDay(day.id)}
                  className={`inline-flex h-11 items-center justify-center rounded-[8px] border text-[13px] font-semibold transition-colors ${
                    active
                      ? 'border-[#2A4B6C] bg-[#2A4B6C] text-white'
                      : 'border-[#CBD5DF] bg-white text-[#3A4B5C] hover:bg-[#F1F5F8]'
                  }`}
                >
                  {day.short}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <h2 className="text-[15px] font-bold text-[#0F1B26]">Format sesi tersedia</h2>
          <p className="mt-0.5 text-[12.5px] text-[#566778]">
            Minimal satu format harus aktif agar klien dapat memilih cara konseling.
          </p>
          <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              aria-pressed={formats.includes('video')}
              onClick={() => toggleFormat('video')}
              className={`flex flex-col items-start rounded-[10px] border p-4 text-left transition-colors ${
                formats.includes('video')
                  ? 'border-[#2A4B6C] bg-[#EAF1F7]/60'
                  : 'border-[#CBD5DF] bg-white hover:bg-[#F6F8FA]'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-[14px] font-bold text-[#0F1B26]">Online · Video Call</span>
                <span
                  className={`text-[11.5px] font-semibold ${
                    formats.includes('video') ? 'text-[#2A4B6C]' : 'text-[#566778]'
                  }`}
                >
                  {formats.includes('video') ? 'Aktif' : 'Nonaktif'}
                </span>
              </div>
              <span className="mt-1 text-[12.5px] text-[#566778]">
                Sesi tatap muka privat 50 menit. Kamera klien bersifat opsional.
              </span>
            </button>

            <button
              type="button"
              aria-pressed={formats.includes('chat')}
              onClick={() => toggleFormat('chat')}
              className={`flex flex-col items-start rounded-[10px] border p-4 text-left transition-colors ${
                formats.includes('chat')
                  ? 'border-[#2A4B6C] bg-[#EAF1F7]/60'
                  : 'border-[#CBD5DF] bg-white hover:bg-[#F6F8FA]'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-[14px] font-bold text-[#0F1B26]">
                  Online · Chat Terstruktur
                </span>
                <span
                  className={`text-[11.5px] font-semibold ${
                    formats.includes('chat') ? 'text-[#2A4B6C]' : 'text-[#566778]'
                  }`}
                >
                  {formats.includes('chat') ? 'Aktif' : 'Nonaktif'}
                </span>
              </div>
              <span className="mt-1 text-[12.5px] text-[#566778]">
                Sesi berbasis teks real-time 50 menit bagi klien yang belum siap berbicara.
              </span>
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <h2 className="text-[15px] font-bold text-[#0F1B26]">Slot jam praktik ({tzLabel})</h2>
          <p className="mt-0.5 text-[12.5px] text-[#566778]">
            Setiap slot otomatis berdurasi 50 menit dengan jeda 10 menit antar sesi.
          </p>
          <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {PRACTICE_SLOT_PRESETS.map((slot) => {
              const active = slots.includes(slot);
              return (
                <button
                  key={slot}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleSlot(slot)}
                  className={`flex items-center justify-between rounded-[8px] border px-3.5 py-2.5 text-left transition-colors ${
                    active
                      ? 'border-[#2A4B6C] bg-[#EAF1F7]/70 text-[#1E3A56]'
                      : 'border-[#CBD5DF] bg-white text-[#566778] hover:bg-[#F6F8FA]'
                  }`}
                >
                  <span className="font-uwind-mono text-[13px] font-bold">
                    {slot} - {addFiftyMinutes(slot)}
                  </span>
                  <span
                    className={`text-[11px] font-semibold ${
                      active ? 'text-[#2A4B6C]' : 'text-[#566778]'
                    }`}
                  >
                    {active ? 'Aktif' : 'Tutup'}
                  </span>
                </button>
              );
            })}
          </div>

          {localError && (
            <div
              role="alert"
              className="mt-4 rounded-[8px] border border-[#E8BDB5] bg-[#FCECE9] px-3.5 py-2.5 text-[13px] font-medium text-[#8E2E20]"
            >
              {localError}
            </div>
          )}
        </div>
      </section>

      <aside className="flex flex-col gap-4 rounded-[20px] border border-[#E2E8EE] bg-white p-5 lg:sticky lg:top-6">
        <h2 className="text-[15px] font-bold text-[#0F1B26]">Ringkasan kapasitas</h2>

        <div className="divide-y divide-[#EDF1F5] border-y border-[#EDF1F5] text-[13px]">
          <div className="flex items-center justify-between py-2.5">
            <span className="text-[#566778]">Status direktori</span>
            <span className={`font-semibold ${accepting ? 'text-[#1D5A44]' : 'text-[#566778]'}`}>
              {accepting ? 'Tampil di Care' : 'Dijeda'}
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="text-[#566778]">Hari aktif</span>
            <span className="font-uwind-mono font-bold text-[#0F1B26]">{days.length} hari / pekan</span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="text-[#566778]">Slot per hari</span>
            <span className="font-uwind-mono font-bold text-[#0F1B26]">{slots.length} slot</span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="text-[#566778]">Estimasi kapasitas</span>
            <span className="font-uwind-mono font-bold text-[#2A4B6C]">
              {weeklyCapacity} sesi / pekan
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="inline-flex h-11 w-full items-center justify-center rounded-[8px] bg-[#2A4B6C] px-4 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#1F3954] disabled:opacity-55"
        >
          {saving ? 'Menyimpan jadwal...' : 'Simpan Jadwal Praktik'}
        </button>

        <p className="text-[12px] leading-[18px] text-[#566778]">
          Perubahan jadwal hanya memengaruhi permintaan booking baru; sesi yang sudah terkonfirmasi tetap aman.
        </p>
      </aside>
    </div>
  );
}
