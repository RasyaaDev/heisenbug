import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { buildPasswordResetEmail, buildVerificationEmail } from './auth.templates.js';
import type { CareSessionFormat, SharedMentalLoadSnapshot } from '../care/care.mapper.js';
import { buildCareBookingOfferEmail } from './care.templates.js';

export interface OutboundMailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
  meta?: {
    kind:
      | 'email_verification'
      | 'password_reset'
      | 'care_booking_offer'
      | 'care_booking_reschedule';
    actionUrl: string;
    token?: string;
    otpCode?: string;
    refCode?: string;
  };
}

let smtpTransporter: Transporter | null = null;
let mailCaptureEnabled = false;
const testMailOutbox: OutboundMailMessage[] = [];

function getSmtpTransporter(): Transporter {
  if (!smtpTransporter) {
    smtpTransporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE || env.SMTP_PORT === 465,
      auth:
        env.SMTP_USER && env.SMTP_PASS
          ? {
              user: env.SMTP_USER,
              pass: env.SMTP_PASS,
            }
          : undefined,
    });
  }
  return smtpTransporter;
}

async function sendViaResend(message: OutboundMailMessage): Promise<void> {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.MAIL_FROM,
      to: [message.to],
      subject: message.subject,
      text: message.text,
      html: message.html,
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    const bodyText = await response.text().catch(() => '');
    throw new Error(`Resend API returned HTTP ${response.status}: ${bodyText.slice(0, 200)}`);
  }
}

export async function sendMail(message: OutboundMailMessage): Promise<void> {
  if (env.NODE_ENV === 'test' || mailCaptureEnabled) {
    testMailOutbox.push(message);
    return;
  }

  if (env.MAIL_PROVIDER === 'smtp') {
    const transporter = getSmtpTransporter();
    await transporter.sendMail({
      from: env.MAIL_FROM,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
    return;
  }

  if (env.MAIL_PROVIDER === 'resend') {
    await sendViaResend(message);
    return;
  }

  logger.info(
    {
      mailProvider: 'console',
      to: message.to,
      subject: message.subject,
      kind: message.meta?.kind,
      actionUrl: env.NODE_ENV === 'development' ? message.meta?.actionUrl : undefined,
    },
    'Transactional email dispatched to console transport',
  );
}

export async function sendVerificationEmail(params: {
  to: string;
  nama: string;
  token: string;
  otpCode: string;
}): Promise<void> {
  const verifyUrl = `${env.APP_PUBLIC_URL}/verify-email?token=${encodeURIComponent(params.token)}`;
  const rendered = buildVerificationEmail({
    appName: env.APP_NAME,
    nama: params.nama,
    verifyUrl,
    otpCode: params.otpCode,
    ttlHours: env.EMAIL_VERIFICATION_TTL_HOURS,
  });

  await sendMail({
    to: params.to,
    ...rendered,
    meta: {
      kind: 'email_verification',
      actionUrl: verifyUrl,
      token: params.token,
      otpCode: params.otpCode,
    },
  });
}

export async function sendPasswordResetEmail(params: {
  to: string;
  nama: string;
  token: string;
  otpCode: string;
}): Promise<void> {
  const resetUrl = `${env.APP_PUBLIC_URL}/reset-password?token=${encodeURIComponent(params.token)}`;
  const rendered = buildPasswordResetEmail({
    appName: env.APP_NAME,
    nama: params.nama,
    resetUrl,
    otpCode: params.otpCode,
    ttlMinutes: env.PASSWORD_RESET_TTL_MINUTES,
  });

  await sendMail({
    to: params.to,
    ...rendered,
    meta: {
      kind: 'password_reset',
      actionUrl: resetUrl,
      token: params.token,
      otpCode: params.otpCode,
    },
  });
}

export async function sendCareBookingOfferEmail(params: {
  to: string;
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
  isReschedule?: boolean;
}): Promise<void> {
  const portalUrl = `${env.APP_PUBLIC_URL}/psikolog`;
  const rendered = buildCareBookingOfferEmail({
    appName: env.APP_NAME,
    psychologistName: params.psychologistName,
    clientName: params.clientName,
    clientEmail: params.clientEmail,
    refCode: params.refCode,
    sessionDate: params.sessionDate,
    timeStart: params.timeStart,
    timeEnd: params.timeEnd,
    format: params.format,
    clientNote: params.clientNote,
    shareWeeklyLoad: params.shareWeeklyLoad,
    sharedLoadSnapshot: params.sharedLoadSnapshot,
    portalUrl,
    isReschedule: params.isReschedule,
  });

  await sendMail({
    to: params.to,
    ...rendered,
    meta: {
      kind: params.isReschedule ? 'care_booking_reschedule' : 'care_booking_offer',
      actionUrl: portalUrl,
      refCode: params.refCode,
    },
  });
}

export function setTestMailCapture(enabled: boolean): void {
  if (env.NODE_ENV === 'production') return;
  mailCaptureEnabled = enabled;
}

export function getTestMailOutbox(): OutboundMailMessage[] {
  return testMailOutbox;
}

export function clearTestMailOutbox(): void {
  testMailOutbox.length = 0;
}
