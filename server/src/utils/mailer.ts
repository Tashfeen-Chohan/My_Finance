import nodemailer from "nodemailer";
import { BadRequestError } from "../errors/ApiError";

export function getRideLedgerClientUrl(): string {
  return (process.env.CLIENT_URL || "https://my-finance-vault.vercel.app").replace(/\/$/, "");
}

export function getRideLedgerLogoUrl(): string {
  return `${getRideLedgerClientUrl()}/icons/icon-192x192.png`;
}

export function getSmtpCredentials(): { user: string; pass: string; defaultTo: string } {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const defaultTo = process.env.BACKUP_EMAIL_TO || user || "";

  if (!user || !pass) {
    throw BadRequestError("SMTP_USER and SMTP_PASS must be configured to send emails");
  }

  return { user, pass, defaultTo };
}

export async function sendGmailMessage(options: {
  fromName: string;
  to: string;
  subject: string;
  text: string;
  html: string;
  attachments?: Array<{ filename: string; content: Buffer; contentType: string }>;
}): Promise<void> {
  const { user, pass } = getSmtpCredentials();
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });

  await transporter.sendMail({
    from: `"${options.fromName}" <${user}>`,
    to: options.to,
    subject: options.subject,
    text: options.text,
    html: options.html,
    attachments: options.attachments,
  });
}
