import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { logger } from './logger.js';

export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

const outboxLog: Array<EmailOptions & { sentAt: string }> = [];

export function getOutboxEmails() {
  return outboxLog;
}

export async function sendTransactionalEmail(options: EmailOptions): Promise<void> {
  outboxLog.unshift({
    ...options,
    sentAt: new Date().toISOString(),
  });
  if (outboxLog.length > 100) outboxLog.pop();

  if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS) {
    try {
      const transporter = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465,
        auth: {
          user: env.SMTP_USER,
          pass: env.SMTP_PASS,
        },
      });
      await transporter.sendMail({
        from: env.EMAIL_FROM,
        to: options.to,
        subject: options.subject,
        text: options.text,
        html: options.html,
      });
      logger.info('Transactional email delivered via SMTP', { to: options.to, subject: options.subject });
      return;
    } catch (error) {
      logger.warn('SMTP delivery failed, falling back to local email outbox log', {
        to: options.to,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  logger.info('Transactional email recorded in local development outbox', {
    to: options.to,
    subject: options.subject,
  });
}
