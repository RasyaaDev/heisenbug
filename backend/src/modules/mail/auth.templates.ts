function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatOtpDisplay(code: string): string {
  return code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code;
}

export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
}

export function buildVerificationEmail(params: {
  appName: string;
  nama: string;
  verifyUrl: string;
  otpCode: string;
  ttlHours: number;
}): RenderedEmail {
  const safeApp = escapeHtml(params.appName);
  const safeName = escapeHtml(params.nama);
  const safeUrl = escapeHtml(params.verifyUrl);
  const displayOtp = escapeHtml(formatOtpDisplay(params.otpCode));

  const subject = `Kode verifikasi ${params.otpCode} untuk akun ${params.appName}-mu`;
  const text = [
    `Halo ${params.nama},`,
    '',
    `Satu langkah lagi sebelum kamu mulai curhat dan mengatur ritme harian di ${params.appName}.`,
    `Kode verifikasi (OTP) kamu: ${params.otpCode}`,
    '',
    `Atau klik tautan berikut dalam ${params.ttlHours} jam untuk verifikasi otomatis:`,
    params.verifyUrl,
    '',
    `Jangan bagikan kode ini kepada siapa pun. Jika kamu tidak merasa mendaftar di ${params.appName}, abaikan saja email ini.`,
  ].join('\n');

  const html = `<!doctype html>
<html lang="id">
  <body style="margin:0;padding:24px;background-color:#EFF5F1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#111817;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #DDE7E4;border-radius:16px;padding:32px;">
      <tr>
        <td>
          <p style="margin:0 0 16px;font-size:20px;font-weight:700;color:#356059;">${safeApp}</p>
          <h1 style="margin:0 0 12px;font-size:22px;line-height:30px;color:#111817;">Halo ${safeName}, verifikasi emailmu yuk</h1>
          <p style="margin:0 0 20px;font-size:15px;line-height:24px;color:#4B5B58;">
            Masukkan kode verifikasi 6 digit di bawah ini pada halaman verifikasi ${safeApp}, atau klik tombol konfirmasi langsung.
          </p>
          <div style="margin:0 0 24px;padding:18px 20px;background-color:#EFF5F1;border:1px solid #C9DED7;border-radius:14px;text-align:center;">
            <p style="margin:0 0 6px;font-size:11px;font-weight:600;letter-spacing:1.2px;text-transform:uppercase;color:#356059;">KODE VERIFIKASI EMAIL</p>
            <p style="margin:0;font-family:'Cascadia Mono','JetBrains Mono',ui-monospace,monospace;font-size:32px;font-weight:700;letter-spacing:6px;color:#111817;">${displayOtp}</p>
          </div>
          <p style="margin:0 0 24px;text-align:center;">
            <a href="${safeUrl}" style="display:inline-block;padding:12px 24px;background-color:#356059;color:#FFFFFF;text-decoration:none;border-radius:12px;font-size:14px;font-weight:600;">Verifikasi Lewat Tautan</a>
          </p>
          <p style="margin:0 0 12px;font-size:13px;line-height:20px;color:#566562;">
            Kode dan tautan ini berlaku selama ${params.ttlHours} jam untuk sekali pakai. Jika tombol tidak berfungsi, salin tautan ini ke browser:
          </p>
          <p style="margin:0 0 20px;font-size:12px;line-height:18px;word-break:break-all;color:#356059;">${safeUrl}</p>
          <p style="margin:0;font-size:12px;line-height:18px;color:#566562;">
            Jangan bagikan kode ini kepada siapa pun. Tidak merasa mendaftar di ${safeApp}? Abaikan email ini dengan tenang.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}

export function buildPasswordResetEmail(params: {
  appName: string;
  nama: string;
  resetUrl: string;
  otpCode: string;
  ttlMinutes: number;
}): RenderedEmail {
  const safeApp = escapeHtml(params.appName);
  const safeName = escapeHtml(params.nama);
  const safeUrl = escapeHtml(params.resetUrl);
  const displayOtp = escapeHtml(formatOtpDisplay(params.otpCode));

  const subject = `Kode reset sandi ${params.otpCode} untuk akun ${params.appName}`;
  const text = [
    `Halo ${params.nama},`,
    '',
    `Kami menerima permintaan untuk mengatur ulang kata sandi akun ${params.appName}-mu.`,
    `Kode reset kata sandi (OTP) kamu: ${params.otpCode}`,
    '',
    `Atau buka tautan berikut dalam ${params.ttlMinutes} menit untuk membuat kata sandi baru:`,
    params.resetUrl,
    '',
    `Jika kamu tidak meminta reset kata sandi, abaikan email ini. Akunmu tetap aman.`,
  ].join('\n');

  const html = `<!doctype html>
<html lang="id">
  <body style="margin:0;padding:24px;background-color:#EFF5F1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#111817;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #DDE7E4;border-radius:16px;padding:32px;">
      <tr>
        <td>
          <p style="margin:0 0 16px;font-size:20px;font-weight:700;color:#356059;">${safeApp}</p>
          <h1 style="margin:0 0 12px;font-size:22px;line-height:30px;color:#111817;">Atur ulang kata sandimu</h1>
          <p style="margin:0 0 20px;font-size:15px;line-height:24px;color:#4B5B58;">
            Halo ${safeName}, masukkan kode 6 digit di bawah ini atau klik tombol reset dalam ${params.ttlMinutes} menit untuk membuat kata sandi baru akun ${safeApp}-mu.
          </p>
          <div style="margin:0 0 24px;padding:18px 20px;background-color:#FBF2E0;border:1px solid #EBD6A7;border-radius:14px;text-align:center;">
            <p style="margin:0 0 6px;font-size:11px;font-weight:600;letter-spacing:1.2px;text-transform:uppercase;color:#6B4812;">KODE RESET KATA SANDI</p>
            <p style="margin:0;font-family:'Cascadia Mono','JetBrains Mono',ui-monospace,monospace;font-size:32px;font-weight:700;letter-spacing:6px;color:#111817;">${displayOtp}</p>
          </div>
          <p style="margin:0 0 24px;text-align:center;">
            <a href="${safeUrl}" style="display:inline-block;padding:12px 24px;background-color:#356059;color:#FFFFFF;text-decoration:none;border-radius:12px;font-size:14px;font-weight:600;">Buat Kata Sandi Baru</a>
          </p>
          <p style="margin:0 0 12px;font-size:13px;line-height:20px;color:#566562;">
            Demi keamanan, kode dan tautan hanya berlaku ${params.ttlMinutes} menit untuk sekali pakai. Setelah kata sandi diperbarui, semua sesi aktif lainnya akan dikeluarkan otomatis.
          </p>
          <p style="margin:0 0 20px;font-size:12px;line-height:18px;word-break:break-all;color:#356059;">${safeUrl}</p>
          <p style="margin:0;font-size:12px;line-height:18px;color:#566562;">
            Tidak meminta reset kata sandi? Abaikan email ini, kata sandimu tidak berubah.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}
