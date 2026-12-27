import { json, errorJson, readJsonBody } from '../lib/http.js';
import { isValidEmail, sanitizeText } from '../lib/validation.js';
import { checkRateLimit, getClientIp } from '../lib/auth.js';
import { sha256Hex } from '../lib/crypto.js';
import { sendContactNotificationEmail, isEmailDeliveryEnabled } from '../lib/email.js';

export async function onRequestPost({ request, env }) {
  try {
    const body = await readJsonBody(request);
    if (!body.ok) return errorJson(body.error, 400, 'INVALID_BODY');

    const { name, email, subject, message, website, hp_ref } = body.data;

    // Honeypot anti-spam fields: reject only if a bot fills hidden honeypot inputs
    if (
      (website && String(website).trim().length > 0) ||
      (hp_ref && String(hp_ref).trim().length > 0)
    ) {
      return errorJson('Spam detected.', 400, 'SPAM_REJECTED');
    }

    const cleanName = sanitizeText(name, 120);
    const cleanEmail = sanitizeText(email, 254);
    const cleanSubject = sanitizeText(subject, 200);
    const cleanMessage = sanitizeText(message, 4000);

    if (cleanName.length < 2) {
      return errorJson('Please enter your name (at least 2 characters).', 400, 'VALIDATION_ERROR');
    }
    if (!isValidEmail(cleanEmail)) {
      return errorJson('Please enter a valid email address.', 400, 'VALIDATION_ERROR');
    }
    if (cleanSubject.length < 2) {
      return errorJson('Please enter a subject.', 400, 'VALIDATION_ERROR');
    }
    if (cleanMessage.length < 10) {
      return errorJson('Please enter a message of at least 10 characters.', 400, 'VALIDATION_ERROR');
    }

    const ip = getClientIp(request);
    const ipHash = await sha256Hex(ip);

    // Prevent identical duplicate submissions within 60 seconds
    const dup = await env.DB.prepare(
      `SELECT id FROM contact_messages
       WHERE ip_hash = ? AND email = ? AND subject = ? AND message = ?
         AND created_at >= datetime('now', '-60 seconds')
       LIMIT 1`
    )
      .bind(ipHash, cleanEmail, cleanSubject, cleanMessage)
      .first();

    if (dup) {
      return errorJson(
        'Your message was already received. Please wait a moment before sending again.',
        409,
        'DUPLICATE_SUBMISSION'
      );
    }

    const rl = await checkRateLimit(env.DB, `contact:${ipHash}`, 5, 900);
    if (!rl.allowed) {
      return errorJson(
        'Too many contact submissions. Please wait a few minutes before trying again.',
        429,
        'RATE_LIMITED',
        { retryAfter: rl.retryAfter }
      );
    }

    const createdAt = new Date().toISOString();
    const emailEnabled = isEmailDeliveryEnabled(env);

    if (!emailEnabled) {
      const result = await env.DB.prepare(
        `INSERT INTO contact_messages (name, email, subject, message, status, ip_hash, email_status, email_error, email_attempts, created_at)
         VALUES (?, ?, ?, ?, 'unread', ?, 'pending', 'Email notifications disabled', 0, ?)`
      )
        .bind(cleanName, cleanEmail, cleanSubject, cleanMessage, ipHash, createdAt)
        .run();

      return json(
        {
          ok: true,
          id: result.meta?.last_row_id || null,
          emailEnabled: false,
          emailStatus: 'disabled',
          message: 'Message received successfully.',
        },
        201
      );
    }

    const result = await env.DB.prepare(
      `INSERT INTO contact_messages (name, email, subject, message, status, ip_hash, email_status, email_attempts, created_at)
       VALUES (?, ?, ?, ?, 'unread', ?, 'pending', 0, ?)`
    )
      .bind(cleanName, cleanEmail, cleanSubject, cleanMessage, ipHash, createdAt)
      .run();

    const messageId = result.meta?.last_row_id || null;
    const delivery = await sendContactNotificationEmail(env, {
      id: messageId,
      name: cleanName,
      email: cleanEmail,
      subject: cleanSubject,
      message: cleanMessage,
      createdAt,
    });

    if (messageId) {
      if (delivery.ok) {
        await env.DB.prepare(
          `UPDATE contact_messages
           SET email_status = 'sent', email_provider_id = ?, email_error = '', email_attempts = email_attempts + 1, email_sent_at = datetime('now')
           WHERE id = ?`
        )
          .bind(delivery.providerId || '', messageId)
          .run();
      } else {
        await env.DB.prepare(
          `UPDATE contact_messages
           SET email_status = 'failed', email_error = ?, email_attempts = email_attempts + 1
           WHERE id = ?`
        )
          .bind(delivery.error || 'Email delivery failed.', messageId)
          .run();
      }
    }

    return json(
      {
        ok: true,
        id: messageId,
        emailEnabled: true,
        emailStatus: delivery.ok ? 'sent' : 'failed',
        message: delivery.ok
          ? 'Email sent successfully. Your message has been delivered to Ajeesha A.’s inbox.'
          : 'Your message was saved in the portfolio inbox, but email notification could not be delivered right now.',
      },
      201
    );
  } catch {
    return errorJson('Unable to save your message right now. Please try again later.', 500, 'INTERNAL_ERROR');
  }
}
