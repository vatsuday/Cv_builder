import nodemailer from "nodemailer";
import { logger } from "./logger";

/* Mail abstraction. SMTP_URL (smtp://user:pass@host:587) enables real delivery.
   Without it, messages are logged and — only when MAIL_DEV_ECHO=1 — returned to the caller so
   dev/test flows can follow the link. Never enable MAIL_DEV_ECHO in production. */

export interface Mail { to: string; subject: string; text: string; html?: string }
export interface MailResult { delivered: boolean; echo?: string }

const from = process.env.MAIL_FROM ?? "CareerOS <no-reply@localhost>";
let transport: nodemailer.Transporter | null = null;

export async function sendMail(m: Mail): Promise<MailResult> {
  if (process.env.SMTP_URL) {
    transport ??= nodemailer.createTransport(process.env.SMTP_URL);
    await transport.sendMail({ from, ...m });
    logger.info({ subject: m.subject }, "mail sent");
    return { delivered: true };
  }
  logger.info({ subject: m.subject }, "mail not delivered (no SMTP_URL configured)");
  return { delivered: false, echo: process.env.MAIL_DEV_ECHO === "1" ? m.text : undefined };
}
