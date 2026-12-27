import nodemailer from 'nodemailer';

export function isSmtpConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function getTransporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

export async function sendEmail({ to, subject, html, text }) {
  if (!isSmtpConfigured()) {
    return {
      configured: false,
      sent: false,
      reason: 'SMTP email credentials are not configured in backend/.env (SMTP_HOST, SMTP_USER, SMTP_PASS).',
    };
  }
  try {
    const from = process.env.SMTP_FROM || `ShikshaSetu <${process.env.SMTP_USER}>`;
    const transporter = getTransporter();
    const info = await transporter.sendMail({ from, to, subject, text, html });
    return { configured: true, sent: true, messageId: info.messageId };
  } catch (err) {
    return { configured: true, sent: false, reason: err.message };
  }
}
