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
    <div className="flex w-full flex-col gap-5">
      <section className="rounded-[18px] border border-[#DCEAE4] bg-[#EEF6F2] px-6 py-5">
        <h1 className="text-[22px] font-bold leading-[28px] text-[#111817]">Jadwal Praktik</h1>
        <p className="mt-1 text-[13px] text-[#4E605C]">
          Atur hari aktif, format sesi, dan slot jam yang muncul pada kalender booking klien di Uwind Care.
        </p>
      </section>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.25fr)_340px]">
        <section className="flex flex-col gap-6 rounded-[18px] border border-[#E3ECEA] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EDF3F1] pb-5">
            <div>
              <h2 className="text-[15px] font-bold text-[#111817]">Status Penerimaan Booking</h2>
              <p className="mt-0.5 text-[12.5px] text-[#566562]">
                Matikan sementara jika kamu sedang cuti atau kuota sesi pekan ini sudah penuh.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={accepting}
              onClick={() => setAccepting((prev) => !prev)}
              className={`inline-flex h-10 items-center gap-2.5 rounded-[12px] border px-4 text-[12.5px] font-bold transition-colors ${
                accepting
                  ? 'border-[#2F5952] bg-[#E5F2EC] text-[#234A42]'
                  : 'border-[#DCE8E4] bg-[#F7FAF9] text-[#566562]'
              }`}
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${accepting ? 'bg-[#2F5952]' : 'bg-[#9DB3AE]'}`}
              />
              <span>{accepting ? 'Aktif Menerima Booking' : 'Sedang Dijeda'}</span>
            </button>
          </div>

          <div className="border-b border-[#EDF3F1] pb-5">
            <h2 className="text-[15px] font-bold text-[#111817]">Hari Praktik Aktif</h2>
            <p className="mt-0.5 text-[12.5px] text-[#566562]">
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
                    className={`inline-flex h-11 items-center justify-center rounded-[12px] border text-[13px] font-semibold transition-colors ${
                      active
                        ? 'border-[#2F5952] bg-[#2F5952] text-white'
                        : 'border-[#DCE8E4] bg-white text-[#4B5B58] hover:bg-[#F5F9F8]'
                    }`}
                  >
                    {day.short}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-b border-[#EDF3F1] pb-5">
            <h2 className="text-[15px] font-bold text-[#111817]">Format Sesi Tersedia</h2>
            <p className="mt-0.5 text-[12.5px] text-[#566562]">
              Minimal satu format harus aktif agar klien dapat memilih cara konseling.
            </p>
            <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                aria-pressed={formats.includes('video')}
                onClick={() => toggleFormat('video')}
                className={`flex flex-col items-start rounded-[14px] border p-4 text-left transition-colors ${
                  formats.includes('video')
                    ? 'border-[#2F5952] bg-[#F4FAF7]'
                    : 'border-[#DCE8E4] bg-white hover:bg-[#F8FBFA]'
                }`}
              >
                <span className="text-[14px] font-bold text-[#111817]">Online · Video Call</span>
                <span className="mt-1 text-[12px] text-[#566562]">
                  Sesi tatap muka privat 50 menit. Kamera klien bersifat opsional.
                </span>
              </button>

              <button
                type="button"
                aria-pressed={formats.includes('chat')}
                onClick={() => toggleFormat('chat')}
                className={`flex flex-col items-start rounded-[14px] border p-4 text-left transition-colors ${
                  formats.includes('chat')
                    ? 'border-[#2F5952] bg-[#F4FAF7]'
                    : 'border-[#DCE8E4] bg-white hover:bg-[#F8FBFA]'
                }`}
              >
                <span className="text-[14px] font-bold text-[#111817]">Online · Chat Terstruktur</span>
                <span className="mt-1 text-[12px] text-[#566562]">
                  Sesi berbasis teks real-time 50 menit bagi klien yang belum siap berbicara.
                </span>
              </button>
            </div>
          </div>

          <div>
            <h2 className="text-[15px] font-bold text-[#111817]">
              Slot Jam Praktik ({tzLabel})
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#566562]">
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
                    className={`flex flex-col items-start rounded-[12px] border px-3.5 py-2.5 text-left transition-colors ${
                      active
                        ? 'border-[#2F5952] bg-[#E8F3EE] text-[#111817]'
                        : 'border-[#DCE8E4] bg-white text-[#566562] hover:bg-[#F7FAF9]'
                    }`}
                  >
                    <span className="font-uwind-mono text-[13.5px] font-bold">
                      {slot} - {addFiftyMinutes(slot)}
                    </span>
                    <span className="mt-0.5 text-[11px] font-medium">
                      {active ? 'Terbuka untuk booking' : 'Ditutup'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {localError && (
            <div
              role="alert"
              className="rounded-[12px] border border-[#EABEB4] bg-[#FBECE8] px-4 py-2.5 text-[13px] font-medium text-[#7D3022]"
            >
              {localError}
            </div>
          )}
        </section>

        <aside className="flex flex-col gap-4 rounded-[18px] border border-[#CFE2DB] bg-white p-5">
          <h2 className="text-[16px] font-bold text-[#111817]">Ringkasan Kapasitas</h2>

          <div className="divide-y divide-[#EDF3F1] border-y border-[#EDF3F1] text-[13px]">
            <div className="flex items-center justify-between py-3">
              <span className="text-[#566562]">Status Direktori</span>
              <span className="font-bold text-[#234A42]">
                {accepting ? 'Tampil di Care' : 'Dijeda'}
              </span>
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="text-[#566562]">Hari Aktif</span>
              <span className="font-bold text-[#111817]">{days.length} hari / pekan</span>
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="text-[#566562]">Slot per Hari</span>
              <span className="font-uwind-mono font-bold text-[#111817]">{slots.length} slot</span>
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="text-[#566562]">Estimasi Kapasitas</span>
              <span className="font-uwind-mono font-bold text-[#2F5952]">
                {weeklyCapacity} sesi / pekan
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex h-11 w-full items-center justify-center rounded-[12px] bg-[#2F5952] px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#244741] disabled:opacity-55"
          >
            {saving ? 'Menyimpan Jadwal...' : 'Simpan Jadwal Praktik'}
          </button>

          <p className="text-[12px] leading-[18px] text-[#566562]">
            Perubahan jadwal hanya memengaruhi permintaan booking baru; sesi yang sudah terkonfirmasi tetap aman.
          </p>
        </aside>
      </div>
    </div>
  );
}
