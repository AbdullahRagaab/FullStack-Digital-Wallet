import nodemailer from 'nodemailer';

// In tests, sent mail is kept here instead of being delivered.
export const outbox = [];

let transport = null;
const getTransport = () => {
  if (!process.env.SMTP_HOST) return null;
  if (!transport) {
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
  }
  return transport;
};

// Returns true when the mail was handed over. Never throws, and never logs the message body.
export const sendMail = async ({ to, subject, text }) => {
  if (process.env.NODE_ENV === 'test') {
    outbox.push({ to, subject, text });
    return true;
  }
  const t = getTransport();
  if (!t) {
    console.warn('Email not sent: SMTP_HOST is not configured');
    return false;
  }
  try {
    await t.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text });
    return true;
  } catch (error) {
    console.error('Email send failed:', error.message);
    return false;
  }
};
