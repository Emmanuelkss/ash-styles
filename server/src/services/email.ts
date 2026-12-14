import fs from "node:fs/promises";
import path from "node:path";
import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../config/env.js";
import { logger } from "../lib/logger.js";
import { prisma } from "../lib/prisma.js";

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  template: string;
  replyTo?: string;
  attachments?: { filename: string; content: Buffer; contentType: string }[];
}

let transporter: Transporter | null = null;
function getTransporter(): Transporter | null {
  if (!env.smtpEnabled) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE === "true",
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
      connectionTimeout: 15_000,
      greetingTimeout: 15_000,
    });
  }
  return transporter;
}

/** Test hook: captured messages when NODE_ENV=test. */
export const sentEmails: EmailMessage[] = [];

/**
 * Sends an email. Never throws: a failed email must not break a booking or a
 * webhook. Without SMTP settings (development), the email is written to
 * server/tmp/emails so it can be opened in a browser.
 */
export async function sendEmail(msg: EmailMessage): Promise<boolean> {
  let status = "sent";
  let error: string | undefined;
  try {
    if (env.isTest) {
      sentEmails.push(msg);
    } else {
      const t = getTransporter();
      if (t) {
        await t.sendMail({
          from: env.EMAIL_FROM,
          to: msg.to,
          replyTo: msg.replyTo,
          subject: msg.subject,
          html: msg.html,
          text: msg.text,
          attachments: msg.attachments,
        });
      } else {
        status = "skipped";
        const dir = path.resolve("tmp/emails");
        await fs.mkdir(dir, { recursive: true });
        const base = `${Date.now()}-${msg.template}`;
        await fs.writeFile(path.join(dir, `${base}.html`), `<!-- To: ${msg.to} | Subject: ${msg.subject} -->\n${msg.html}`);
        for (const a of msg.attachments ?? []) await fs.writeFile(path.join(dir, `${base}-${a.filename}`), a.content);
        logger.info({ to: msg.to, subject: msg.subject, dir }, "SMTP not configured: email saved to disk instead of sent");
      }
    }
  } catch (e) {
    status = "failed";
    error = e instanceof Error ? e.message : String(e);
    logger.error({ err: e, template: msg.template }, "Email failed");
  }
  await prisma.emailLog
    .create({ data: { to: msg.to, template: msg.template, subject: msg.subject.slice(0, 250), status, error } })
    .catch(() => undefined);
  return status !== "failed";
}
