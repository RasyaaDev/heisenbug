import { useState, type FormEvent } from 'react';
import { ApiClientError, clearAllPlans, exportUserData } from '../../lib/api';
import {
  clearLocalCurhatAndBrainDump,
  hashLocalPin,
  type PrivacyPrefs,
} from '../../utils/settingsStorage';
import { SettingsToggle } from './SettingsPrimitives';

interface SettingsPrivacyTabProps {
  prefs: PrivacyPrefs;
  onChangePrefs: (next: PrivacyPrefs) => void;
  onHistoryCleared: (deletedPlans: number) => void;
}

export function SettingsPrivacyTab({
  prefs,
  onChangePrefs,
  onHistoryCleared,
}: SettingsPrivacyTabProps) {
  const [configuringPin, setConfiguringPin] = useState(false);
  const [pinDraft, setPinDraft] = useState('');
  const [exporting, setExporting] = useState(false);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function handlePinToggle(next: boolean) {
    setErrorMessage(null);
    setStatusMessage(null);
    if (!next) {
      setConfiguringPin(false);
      setPinDraft('');
      onChangePrefs({ ...prefs, pinEnabled: false, pinHash: null });
      return;
    }
    if (prefs.pinHash) {
      onChangePrefs({ ...prefs, pinEnabled: true });
      return;
    }
    setConfiguringPin(true);
  }

  async function handleSavePin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const digits = pinDraft.replace(/\D/g, '');
    if (digits.length !== 6) {
      setErrorMessage('PIN lokal harus terdiri dari tepat 6 angka.');
      return;
    }
    const pinHash = await hashLocalPin(digits);
    onChangePrefs({ ...prefs, pinEnabled: true, pinHash });
    setConfiguringPin(false);
    setPinDraft('');
    setErrorMessage(null);
    setStatusMessage('Kunci PIN lokal 6 digit aktif di perangkat ini.');
  }

  async function handleExport() {
    setExporting(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await exportUserData();
      const jsonBlob = new Blob([JSON.stringify(res.data, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(jsonBlob);
      const anchor = document.createElement('a');
      const todayStamp = new Date().toISOString().slice(0, 10);
      anchor.href = url;
      anchor.download = `uwind-data-${todayStamp}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setStatusMessage(`Salinan data pribadimu (${res.data.plans.length} rencana) berhasil diunduh.`);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : 'Gagal mengekspor data pribadi.',
      );
    } finally {
      setExporting(false);
    }
  }

  async function handleConfirmClearHistory() {
    setClearing(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await clearAllPlans();
      clearLocalCurhatAndBrainDump();
      setConfirmingClear(false);
      onHistoryCleared(res.data.deleted_plans);
      setStatusMessage(res.data.message);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : 'Gagal menghapus riwayat curhat.',
      );
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto px-6 py-5 sm:px-7">
        <div className="flex items-start gap-3.5 rounded-[14px] bg-[#EFF5F1] px-4 py-3.5">
          <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#E1EFE8] text-[#2F5952]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M12 3.5L5.5 6.2V11.8C5.5 16.1 8.3 19.6 12 21C15.7 19.6 18.5 16.1 18.5 11.8V6.2L12 3.5Z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M9.3 12.2L11.2 14L14.9 10.2"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <div className="min-w-0">
            <p className="text-[13.5px] font-semibold text-[#111817]">
              Curhat harian terpisah penuh dari Kanal Psikolog (Care)
            </p>
            <p className="mt-0.5 text-[12px] leading-[18px] text-[#4B5B58]">
              Teks curhatmu hanya dipakai menyusun 3 Tugas Utama dan tidak dikirim ke psikolog mitra
              kecuali kamu menyetujuinya secara eksplisit.
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-4 border-b border-[#EAF0EE] pb-4">
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-[#111817]">
              Kunci PIN Lokal untuk Riwayat Curhat (6 Digit)
            </p>
            <p className="mt-0.5 text-[12.5px] text-[#566562]">
              Meminta PIN lokal sebelum membuka Riwayat Curhat &amp; Plan di perangkat ini.
            </p>
          </div>
          <SettingsToggle
            checked={prefs.pinEnabled || configuringPin}
            onChange={handlePinToggle}
            ariaLabel="Kunci PIN Lokal untuk Riwayat Curhat"
          />
        </div>

        {configuringPin && (
          <form
            onSubmit={(e) => void handleSavePin(e)}
            className="mt-3 flex flex-wrap items-center gap-2.5 rounded-[12px] border border-[#DCE8E6] bg-[#F8FBFA] p-3"
          >
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pinDraft}
              onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="Masukkan 6 angka PIN..."
              className="h-9 min-w-[180px] flex-1 rounded-[9px] border border-[#9DB3AE] bg-white px-3 font-uwind-mono text-[13px] tracking-[0.2em] text-[#111817] focus:border-[#2F5952] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex h-9 items-center rounded-[9px] bg-[#2F5952] px-3.5 text-[12.5px] font-semibold text-white hover:bg-[#244741]"
            >
              Simpan PIN
            </button>
            <button
              type="button"
              onClick={() => {
                setConfiguringPin(false);
                setPinDraft('');
              }}
              className="inline-flex h-9 items-center rounded-[9px] px-3 text-[12.5px] font-semibold text-[#566562] hover:bg-[#EAF0EE]"
            >
              Batal
            </button>
          </form>
        )}

        <div className="flex items-center justify-between gap-4 border-b border-[#EAF0EE] py-4">
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-[#111817]">
              Izinkan Ringkasan Beban 7 Hari Dibagikan ke Psikolog Care
            </p>
            <p className="mt-0.5 text-[12.5px] text-[#566562]">
              Default mati. Hanya membagikan skor 1-5 tanpa teks jurnal bila kamu aktifkan saat
              booking.
            </p>
          </div>
          <SettingsToggle
            checked={prefs.shareWeeklyLoadWithCare}
            onChange={(val) => onChangePrefs({ ...prefs, shareWeeklyLoadWithCare: val })}
            ariaLabel="Izinkan Ringkasan Beban 7 Hari Dibagikan ke Psikolog Care"
          />
        </div>

        <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-[#111817]">Ekspor Salinan Data Pribadi</p>
            <p className="mt-0.5 text-[12.5px] text-[#566562]">
              Unduh riwayat curhat, tugas, dan refleksi dalam format JSON.
            </p>
          </div>
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExport()}
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-[10px] border border-[#2F5952] bg-white px-4 text-[13px] font-semibold text-[#111817] transition-colors hover:bg-[#F4F9F7] disabled:opacity-55"
          >
            {exporting ? 'Menyiapkan...' : 'Ekspor Data'}
          </button>
        </div>

        <div className="mt-2 rounded-[14px] border border-[#F2D5CF] bg-[#FDF2F0] px-5 py-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-[#8C2D19]">
                Hapus Semua Riwayat Curhat
              </p>
              <p className="mt-0.5 text-[12.5px] text-[#A44835]">
                Hapus permanen semua catatan curhat dan Brain Dump dari akunmu.
              </p>
            </div>

            {!confirmingClear ? (
              <button
                type="button"
                onClick={() => {
                  setConfirmingClear(true);
                  setErrorMessage(null);
                  setStatusMessage(null);
                }}
                className="inline-flex h-10 shrink-0 items-center justify-center rounded-[10px] bg-[#BD4B37] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#A13D2B]"
              >
                Hapus Riwayat
              </button>
            ) : (
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  disabled={clearing}
                  onClick={() => void handleConfirmClearHistory()}
                  className="inline-flex h-9 items-center justify-center rounded-[9px] bg-[#BD4B37] px-3.5 text-[12.5px] font-semibold text-white hover:bg-[#A13D2B] disabled:opacity-55"
                >
                  {clearing ? 'Menghapus...' : 'Ya, Hapus Semua'}
                </button>
                <button
                  type="button"
                  disabled={clearing}
                  onClick={() => setConfirmingClear(false)}
                  className="inline-flex h-9 items-center justify-center rounded-[9px] border border-[#E6C5BE] bg-white px-3 text-[12.5px] font-semibold text-[#7D3022] hover:bg-[#FBECE8]"
                >
                  Batal
                </button>
              </div>
            )}
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-[12px] border border-[#EABEB4] bg-[#FBECE8] px-3.5 py-2.5 text-[12.5px] font-medium text-[#7D3022]"
          >
            {errorMessage}
          </div>
        )}

        {statusMessage && (
          <div
            role="status"
            className="mt-4 rounded-[12px] border border-[#CBE0D8] bg-[#EFF5F1] px-3.5 py-2.5 text-[12.5px] font-medium text-[#234A42]"
          >
            {statusMessage}
          </div>
        )}
      </div>

      <div className="flex h-[68px] shrink-0 items-center border-t border-[#EAF0EE] bg-white px-6 sm:px-7">
        <p className="text-[12.5px] text-[#566562]">
          Seluruh data pribadimu tetap berada dalam kendalimu.
        </p>
      </div>
    </div>
  );
}
