import { errorJson, json, readJsonBody } from '../../lib/http.js';
import { getClientIp, logAudit, requireAdmin } from '../../lib/auth.js';
import { ALLOWED_MESSAGE_STATUSES } from '../../lib/validation.js';
import { sendContactNotificationEmail, isEmailDeliveryEnabled } from '../../lib/email.js';

export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const status = url.searchParams.get('status');
  const query = status && ALLOWED_MESSAGE_STATUSES.has(status)
    ? env.DB.prepare('SELECT * FROM contact_messages WHERE status = ? ORDER BY id DESC').bind(status)
    : env.DB.prepare('SELECT * FROM contact_messages ORDER BY id DESC');

  const { results } = await query.all();
  return json(
    { ok: true, emailEnabled: isEmailDeliveryEnabled(env), messages: results || [] },
    200,
    { 'Cache-Control': 'no-store' }
  );
}

export async function onRequestPatch({ request, env }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.error, 400, 'INVALID_BODY');
  const id = Number(body.data.id);
  const status = String(body.data.status || '');
  if (!Number.isInteger(id) || id <= 0 || !ALLOWED_MESSAGE_STATUSES.has(status)) {
    return errorJson('Valid message ID and status are required.', 400, 'VALIDATION_ERROR');
  }

  await env.DB.prepare('UPDATE contact_messages SET status = ? WHERE id = ?').bind(status, id).run();
  return json({ ok: true }, 200, { 'Cache-Control': 'no-store' });
}

export async function onRequestPost({ request, env }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  if (!isEmailDeliveryEnabled(env)) {
    return errorJson('Email notifications are currently disabled.', 400, 'EMAIL_DISABLED');
  }

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.error, 400, 'INVALID_BODY');
  const id = Number(body.data.id);
  if (!Number.isInteger(id) || id <= 0) {
    return errorJson('Valid message ID is required.', 400, 'VALIDATION_ERROR');
  }

  const msg = await env.DB.prepare(
    'SELECT id, name, email, subject, message, created_at, email_status FROM contact_messages WHERE id = ?'
  )
    .bind(id)
    .first();

  if (!msg) return errorJson('Contact message not found.', 404, 'NOT_FOUND');
  if (msg.email_status === 'sent') {
    return errorJson('Email notification was already sent for this message.', 409, 'ALREADY_SENT');
  }

  // Atomic lock to prevent concurrent duplicate retries
  const lock = await env.DB.prepare(
    "UPDATE contact_messages SET email_status = 'pending' WHERE id = ? AND email_status != 'sent'"
  )
    .bind(id)
    .run();
  if ((lock.meta?.changes || 0) === 0) {
    return errorJson('Email notification was already sent for this message.', 409, 'ALREADY_SENT');
  }

  const delivery = await sendContactNotificationEmail(env, {
    id: msg.id,
    name: msg.name,
    email: msg.email,
    subject: msg.subject,
    message: msg.message,
    createdAt: msg.created_at,
  });

  if (delivery.ok) {
    await env.DB.prepare(
      `UPDATE contact_messages
       SET email_status = 'sent', email_provider_id = ?, email_error = '', email_attempts = email_attempts + 1, email_sent_at = datetime('now')
       WHERE id = ?`
    )
      .bind(delivery.providerId || '', id)
      .run();
  } else {
    await env.DB.prepare(
      `UPDATE contact_messages
       SET email_status = 'failed', email_error = ?, email_attempts = email_attempts + 1
       WHERE id = ?`
    )
      .bind(delivery.error || 'Email delivery failed.', id)
      .run();
  }

  await logAudit(env.DB, {
    userId: auth.session.user_id,
    action: 'retry_contact_email',
    entityType: 'contact_messages',
    entityId: id,
    details: { emailStatus: delivery.ok ? 'sent' : 'failed' },
    ipAddress: getClientIp(request),
  });

  return json(
    {
      ok: delivery.ok,
      emailStatus: delivery.ok ? 'sent' : 'failed',
      error: delivery.ok ? '' : delivery.error,
    },
    delivery.ok ? 200 : 502,
    { 'Cache-Control': 'no-store' }
  );
}

export async function onRequestDelete({ request, env }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const id = Number(new URL(request.url).searchParams.get('id'));
  if (!Number.isInteger(id) || id <= 0) return errorJson('Valid message ID is required.', 400, 'BAD_REQUEST');

  await env.DB.prepare('DELETE FROM contact_messages WHERE id = ?').bind(id).run();
  await logAudit(env.DB, {
    userId: auth.session.user_id,
    action: 'delete_contact_message',
    entityType: 'contact_messages',
    entityId: id,
    ipAddress: getClientIp(request),
  });
  return json({ ok: true }, 200, { 'Cache-Control': 'no-store' });
}
