import type { CareSessionFormat, SharedMentalLoadSnapshot } from '../care/care.mapper.js';
import type { RenderedEmail } from './auth.templates.js';

const INDONESIAN_DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatIndonesianDate(isoDate: string): string {
  const parts = isoDate.trim().slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isInteger(n))) {
    return isoDate;
  }
  const [year, month, day] = parts as [number, number, number];
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(dt.getTime())) {
    return isoDate;
  }
  const dayName = INDONESIAN_DAYS[dt.getUTCDay()] ?? '';
  const monthName = INDONESIAN_MONTHS[dt.getUTCMonth()] ?? '';
  return `${dayName}, ${dt.getUTCDate()} ${monthName} ${dt.getUTCFullYear()}`;
}

function formatSessionModeLabel(format: CareSessionFormat): string {
  return format === 'chat'
    ? 'Online · Chat Terstruktur (50 menit)'
    : 'Online · Video Call (50 menit)';
}

export interface CareBookingOfferEmailParams {
  appName: string;
  psychologistName: string;
  clientName: string;
  clientEmail: string;
  refCode: string;
  sessionDate: string;
  timeStart: string;
  timeEnd: string;
  format: CareSessionFormat;
  clientNote: string;
  shareWeeklyLoad: boolean;
  sharedLoadSnapshot: SharedMentalLoadSnapshot | null;
  portalUrl: string;
  isReschedule?: boolean;
}

export function buildCareBookingOfferEmail(params: CareBookingOfferEmailParams): RenderedEmail {
  const isReschedule = Boolean(params.isReschedule);
  const formattedDate = formatIndonesianDate(params.sessionDate);
  const scheduleLabel = `${formattedDate} · ${params.timeStart} - ${params.timeEnd} WIB`;
  const formatLabel = formatSessionModeLabel(params.format);
  const trimmedNote = params.clientNote.trim();
  const safeSnapshot = params.shareWeeklyLoad ? params.sharedLoadSnapshot : null;

  const subject = isReschedule
    ? `[${params.appName} Care] Permintaan Ubah Jadwal ${params.refCode} - ${params.clientName}`
    : `[${params.appName} Care] Tawaran Booking Sesi Baru ${params.refCode} - ${params.clientName}`;

  const loadSummaryLines: string[] = [];
  if (params.shareWeeklyLoad) {
    if (safeSnapshot && safeSnapshot.days_recorded > 0) {
      const peakPart = safeSnapshot.peak_day
        ? `${safeSnapshot.peak_day} (${safeSnapshot.peak_load}/5)`
        : `${safeSnapshot.peak_load}/5`;
      loadSummaryLines.push(
        `Ringkasan Beban 7 Hari (diizinkan klien): Rata-rata ${safeSnapshot.average_load}/5, Puncak ${peakPart}, ${safeSnapshot.days_recorded} hari tercatat (tanpa teks curhat pribadi).`,
      );
    } else {
      loadSummaryLines.push(
        'Ringkasan Beban 7 Hari (diizinkan klien): Belum ada catatan beban mental dalam 7 hari terakhir.',
      );
    }
  } else {
    loadSummaryLines.push(
      'Ringkasan Beban 7 Hari: Klien memilih menjaga data beban mingguan tetap privat.',
    );
  }

  const text = [
    `Halo ${params.psychologistName},`,
    '',
    isReschedule
      ? `Ada permintaan perubahan jadwal sesi konseling di ${params.appName} Care yang menunggu konfirmasi ulang dari kamu.`
      : `Ada tawaran booking sesi konseling baru di ${params.appName} Care yang menunggu konfirmasi dari kamu.`,
    '',
    `Kode Referensi : ${params.refCode}`,
    `Nama Klien     : ${params.clientName}${params.clientEmail ? ` (${params.clientEmail})` : ''}`,
    `Jadwal Usulan  : ${scheduleLabel}`,
    `Format Sesi    : ${formatLabel}`,
    `Catatan Klien  : ${trimmedNote || 'Tidak ada catatan tambahan.'}`,
    ...loadSummaryLines,
    '',
    'Silakan buka Portal Psikolog untuk menerima atau menolak tawaran jadwal ini:',
    params.portalUrl,
    '',
    `Email ini dikirim otomatis oleh ${params.appName} Care.`,
  ].join('\n');

  const safeApp = escapeHtml(params.appName);
  const safePsyName = escapeHtml(params.psychologistName);
  const safeClientName = escapeHtml(params.clientName);
  const safeClientEmail = escapeHtml(params.clientEmail);
  const safeRef = escapeHtml(params.refCode);
  const safeSchedule = escapeHtml(scheduleLabel);
  const safeFormat = escapeHtml(formatLabel);
  const safeNoteHtml = trimmedNote
    ? escapeHtml(trimmedNote).replace(/\r?\n/g, '<br />')
    : '<span style="color:#6A7B77;font-style:italic;">Tidak ada catatan tambahan dari klien.</span>';
  const safePortalUrl = escapeHtml(params.portalUrl);

  const badgeText = isReschedule ? 'PERUBAHAN JADWAL SESI' : 'TAWARAN BOOKING BARU';
  const headlineText = isReschedule
    ? 'Permintaan ubah jadwal menunggu konfirmasi'
    : 'Tawaran booking konseling baru masuk';
  const introText = isReschedule
    ? `Halo ${safePsyName}, klien mengajukan jadwal baru untuk sesi konseling berikut di ${safeApp} Care.`
    : `Halo ${safePsyName}, ada klien yang memilih jadwal praktikmu di ${safeApp} Care dan menunggu konfirmasi.`;

  let loadBlockHtml = '';
  if (params.shareWeeklyLoad) {
    if (safeSnapshot && safeSnapshot.days_recorded > 0) {
      const peakText = escapeHtml(
        safeSnapshot.peak_day
          ? `${safeSnapshot.peak_day} (${safeSnapshot.peak_load}/5)`
          : `${safeSnapshot.peak_load}/5`,
      );
      const dailyTrail =
        safeSnapshot.points.length > 0
          ? `<p style="margin:8px 0 0;font-size:12px;line-height:18px;color:#4B5B58;">Rincian harian: ${escapeHtml(
              safeSnapshot.points.map((pt) => `${pt.day_label} ${pt.load_level}/5`).join(' · '),
            )}</p>`
          : '';
      loadBlockHtml = `
          <div style="margin:0 0 22px;padding:16px 18px;background-color:#EFF5F1;border:1px solid #C9DED7;border-radius:14px;">
            <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#356059;">RINGKASAN BEBAN 7 HARI (DIIZINKAN KLIEN)</p>
            <p style="margin:0;font-size:14px;line-height:22px;color:#111817;font-weight:600;">
              Rata-rata ${escapeHtml(String(safeSnapshot.average_load))}/5 &middot; Puncak ${peakText} &middot; ${safeSnapshot.days_recorded} hari tercatat
            </p>
            ${dailyTrail}
            <p style="margin:8px 0 0;font-size:11.5px;line-height:17px;color:#566562;">
              Hanya skor numerik 1-5 yang dibagikan. Teks curhat dan jurnal harian klien tetap terisolasi penuh.
            </p>
          </div>`;
    } else {
      loadBlockHtml = `
          <div style="margin:0 0 22px;padding:14px 18px;background-color:#EFF5F1;border:1px solid #C9DED7;border-radius:14px;">
            <p style="margin:0 0 4px;font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#356059;">RINGKASAN BEBAN 7 HARI (DIIZINKAN KLIEN)</p>
            <p style="margin:0;font-size:13px;line-height:20px;color:#4B5B58;">
              Klien menyetujui berbagi skor beban mingguan, namun belum ada data beban mental yang tercatat dalam 7 hari terakhir.
            </p>
          </div>`;
    }
  } else {
    loadBlockHtml = `
          <div style="margin:0 0 22px;padding:14px 18px;background-color:#F7FAF9;border:1px solid #E2ECE9;border-radius:14px;">
            <p style="margin:0;font-size:12.5px;line-height:19px;color:#566562;">
              Privasi klien: ringkasan beban 7 hari tidak dibagikan pada permintaan sesi ini.
            </p>
          </div>`;
  }

  const html = `<!doctype html>
<html lang="id">
  <body style="margin:0;padding:24px;background-color:#EFF5F1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#111817;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #DDE7E4;border-radius:16px;padding:32px;">
      <tr>
        <td>
          <p style="margin:0 0 12px;font-size:18px;font-weight:700;color:#356059;">${safeApp} Care</p>
          <p style="margin:0 0 14px;">
            <span style="display:inline-block;padding:5px 12px;border-radius:999px;background-color:#FBF2E0;border:1px solid #EBD6A7;font-size:11px;font-weight:700;letter-spacing:0.8px;color:#6B4812;">${badgeText} &middot; ${safeRef}</span>
          </p>
          <h1 style="margin:0 0 10px;font-size:22px;line-height:30px;color:#111817;">${headlineText}</h1>
          <p style="margin:0 0 22px;font-size:14.5px;line-height:22px;color:#4B5B58;">
            ${introText}
          </p>

          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 20px;border:1px solid #E4EEEC;border-radius:14px;background-color:#FAFCFB;padding:16px 18px;">
            <tr>
              <td style="padding:6px 0;font-size:12px;font-weight:700;color:#6A7B77;width:128px;vertical-align:top;">KLIEN</td>
              <td style="padding:6px 0;font-size:14px;font-weight:600;color:#111817;">
                ${safeClientName}${safeClientEmail ? `<br /><span style="font-size:12.5px;font-weight:400;color:#566562;">${safeClientEmail}</span>` : ''}
              </td>
            </tr>
            <tr>
              <td style="padding:6px 0;font-size:12px;font-weight:700;color:#6A7B77;vertical-align:top;">JADWAL</td>
              <td style="padding:6px 0;font-size:14px;font-weight:700;color:#111817;">${safeSchedule}</td>
            </tr>
            <tr>
              <td style="padding:6px 0;font-size:12px;font-weight:700;color:#6A7B77;vertical-align:top;">FORMAT</td>
              <td style="padding:6px 0;font-size:14px;font-weight:600;color:#111817;">${safeFormat}</td>
            </tr>
            <tr>
              <td style="padding:6px 0;font-size:12px;font-weight:700;color:#6A7B77;vertical-align:top;">CATATAN</td>
              <td style="padding:6px 0;font-size:13.5px;line-height:20px;color:#2C3B38;">${safeNoteHtml}</td>
            </tr>
          </table>

          ${loadBlockHtml}

          <p style="margin:0 0 22px;text-align:center;">
            <a href="${safePortalUrl}" style="display:inline-block;padding:13px 26px;background-color:#356059;color:#FFFFFF;text-decoration:none;border-radius:12px;font-size:14px;font-weight:600;">Buka Portal Psikolog &amp; Tanggapi</a>
          </p>

          <p style="margin:0 0 8px;font-size:12.5px;line-height:19px;color:#566562;">
            Jika tombol di atas tidak terbuka, salin tautan Portal Psikolog berikut ke browser:
          </p>
          <p style="margin:0 0 18px;font-size:12px;line-height:18px;word-break:break-all;color:#356059;">${safePortalUrl}</p>
          <p style="margin:0;font-size:12px;line-height:18px;color:#6A7B77;">
            Konfirmasi atau penolakan jadwal dapat dilakukan langsung di tab Permintaan Sesi pada Portal Psikolog ${safeApp}.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}
