import { escapeHtml } from './validation.js';

const DEFAULT_RECIPIENT = 'ajeesha.a31t@gmail.com';

export function isEmailDeliveryEnabled(env = {}) {
  const flag = String(env.ENABLE_EMAIL_NOTIFICATIONS || '').trim().toLowerCase() === 'true';
  if (!flag) return false;
  return Boolean(
    (env.EMAIL_WEBHOOK_URL || '').trim() ||
      (env.BREVO_API_KEY || '').trim() ||
      (env.RESEND_API_KEY || '').trim() ||
      (env.EMAIL_API_KEY || '').trim()
  );
}

function sanitizeProviderError(msg) {
  return String(msg || 'Email delivery failed.')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/x-api-key[:=]\s*[^\s,;]+/gi, 'x-api-key=[REDACTED]')
    .slice(0, 240);
}

function buildEmailBodies({ name, email, subject, message, createdAt }) {
  const safeTimestamp = createdAt || new Date().toISOString();
  const textContent = [
    'New Portfolio Contact Inquiry',
    '-----------------------------',
    `From: ${name} <${email}>`,
    `Reply-To: ${email}`,
    `Subject: ${subject}`,
    `Submitted At (UTC): ${safeTimestamp}`,
    '',
    'Message:',
    message,
  ].join('\n');

  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #171717; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e4ded3; border-radius: 12px; background: #faf8f6;">
      <h2 style="margin-top: 0; color: #ef681f;">New Portfolio Contact Inquiry</h2>
      <p style="margin: 6px 0;"><strong>Name:</strong> ${escapeHtml(name)}</p>
      <p style="margin: 6px 0;"><strong>Email (Reply-To):</strong> <a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></p>
      <p style="margin: 6px 0;"><strong>Subject:</strong> ${escapeHtml(subject)}</p>
      <p style="margin: 6px 0;"><strong>Submitted At (UTC):</strong> ${escapeHtml(safeTimestamp)}</p>
      <hr style="border: none; border-top: 1px solid #e4ded3; margin: 16px 0;" />
      <p style="white-space: pre-wrap; line-height: 1.6; margin: 0;">${escapeHtml(message)}</p>
    </div>
  `.trim();

  return { textContent, htmlContent, safeTimestamp };
}

export async function sendContactNotificationEmail(env, payload) {
  const recipient = (env.CONTACT_RECIPIENT_EMAIL || DEFAULT_RECIPIENT).trim();
  const sender = (env.EMAIL_FROM || '').trim();
  const brevoKey = (env.BREVO_API_KEY || (env.EMAIL_PROVIDER === 'brevo' ? env.EMAIL_API_KEY : '') || '').trim();
  const resendKey = (env.RESEND_API_KEY || (env.EMAIL_PROVIDER === 'resend' ? env.EMAIL_API_KEY : '') || '').trim();
  const webhookUrl = (env.EMAIL_WEBHOOK_URL || '').trim();

  const { textContent, htmlContent, safeTimestamp } = buildEmailBodies(payload);
  const mailSubject = `[Portfolio Inquiry] ${payload.subject}`;

  // Optional custom HTTP relay (used for isolated automated/test verification or custom worker relay)
  if (webhookUrl) {
    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: sender || recipient,
          to: recipient,
          replyTo: payload.email,
          subject: mailSubject,
          text: textContent,
          html: htmlContent,
          submittedAt: safeTimestamp,
        }),
      });
      if (!res.ok) {
        return { ok: false, error: sanitizeProviderError(`Relay returned HTTP ${res.status}`) };
      }
      const data = await res.json().catch(() => ({}));
      return { ok: true, providerId: String(data.id || data.messageId || 'relay-accepted') };
    } catch (err) {
      return { ok: false, error: sanitizeProviderError(err?.message || 'Relay network error') };
    }
  }

  if (brevoKey) {
    if (!sender) {
      return { ok: false, error: 'Email sender address (EMAIL_FROM) is not configured.' };
    }
    try {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-key': brevoKey,
        },
        body: JSON.stringify({
          sender: { name: 'Ajeesha A. Portfolio', email: sender },
          to: [{ email: recipient, name: 'Ajeesha A.' }],
          replyTo: { email: payload.email, name: payload.name },
          subject: mailSubject,
          textContent,
          htmlContent,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: sanitizeProviderError(data.message || `Brevo HTTP ${res.status}`) };
      }
      return { ok: true, providerId: String(data.messageId || 'brevo-accepted') };
    } catch (err) {
      return { ok: false, error: sanitizeProviderError(err?.message || 'Brevo network error') };
    }
  }

  if (resendKey) {
    if (!sender) {
      return { ok: false, error: 'Email sender address (EMAIL_FROM) is not configured.' };
    }
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resendKey}`,
        },
        body: JSON.stringify({
          from: sender,
          to: [recipient],
          reply_to: payload.email,
          subject: mailSubject,
          text: textContent,
          html: htmlContent,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: sanitizeProviderError(data.message || data.name || `Resend HTTP ${res.status}`) };
      }
      return { ok: true, providerId: String(data.id || 'resend-accepted') };
    } catch (err) {
      return { ok: false, error: sanitizeProviderError(err?.message || 'Resend network error') };
    }
  }

  return {
    ok: false,
    error: 'Email delivery service is not configured (set BREVO_API_KEY or RESEND_API_KEY and EMAIL_FROM).',
  };
}
