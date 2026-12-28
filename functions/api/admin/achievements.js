import { errorJson, json, readJsonBody } from '../../lib/http.js';
import { bumpContentVersion, getClientIp, logAudit, requireAdmin } from '../../lib/auth.js';
import {
  ALLOWED_ACHIEVEMENT_CATEGORIES,
  isValidHttpUrl,
  normalizeAlign,
  sanitizeText,
  validatePublishStatus,
} from '../../lib/validation.js';

export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;

  const { results } = await env.DB.prepare(
    'SELECT * FROM achievements ORDER BY display_order ASC, id ASC'
  ).all();
  return json({ ok: true, achievements: results || [] }, 200, { 'Cache-Control': 'no-store' });
}

export async function onRequestPost({ request, env }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.error, 400, 'INVALID_BODY');
  const d = body.data;

  const title = sanitizeText(d.title, 200);
  if (!title) return errorJson('Title is required.', 400, 'VALIDATION_ERROR');
  const category = ALLOWED_ACHIEVEMENT_CATEGORIES.has(d.category) ? d.category : 'achievement';
  const url = sanitizeText(d.url, 500);
  if (!isValidHttpUrl(url)) {
    return errorJson('URL must use http:// or https://.', 400, 'VALIDATION_ERROR');
  }

  const res = await env.DB.prepare(
    `INSERT INTO achievements (
      title, category, organizer, event_date, description, description_align, url, publish_status, display_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      title,
      category,
      sanitizeText(d.organizer, 200),
      sanitizeText(d.event_date, 50),
      sanitizeText(d.description, 1500),
      normalizeAlign(d.description_align),
      url,
      validatePublishStatus(d.publish_status, 'published'),
      Number(d.display_order || 0)
    )
    .run();

  await logAudit(env.DB, {
    userId: auth.session.user_id,
    action: 'create_achievement',
    entityType: 'achievements',
    entityId: res.meta.last_row_id,
    ipAddress: getClientIp(request),
  });

  await bumpContentVersion(env.DB);
  return json({ ok: true, id: res.meta.last_row_id }, 201, { 'Cache-Control': 'no-store' });
}

export async function onRequestPut({ request, env }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.error, 400, 'INVALID_BODY');
  const d = body.data;
  const id = Number(d.id);
  if (!Number.isInteger(id) || id <= 0) return errorJson('Valid ID is required.', 400, 'BAD_REQUEST');

  const title = sanitizeText(d.title, 200);
  if (!title) return errorJson('Title is required.', 400, 'VALIDATION_ERROR');
  const category = ALLOWED_ACHIEVEMENT_CATEGORIES.has(d.category) ? d.category : 'achievement';
  const url = sanitizeText(d.url, 500);
  if (!isValidHttpUrl(url)) {
    return errorJson('URL must use http:// or https://.', 400, 'VALIDATION_ERROR');
  }

  await env.DB.prepare(
    `UPDATE achievements SET
      title = ?, category = ?, organizer = ?, event_date = ?, description = ?, description_align = ?,
      url = ?, publish_status = ?, display_order = ?, updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(
      title,
      category,
      sanitizeText(d.organizer, 200),
      sanitizeText(d.event_date, 50),
      sanitizeText(d.description, 1500),
      normalizeAlign(d.description_align),
      url,
      validatePublishStatus(d.publish_status, 'published'),
      Number(d.display_order || 0),
      id
    )
    .run();

  await bumpContentVersion(env.DB);
  return json({ ok: true }, 200, { 'Cache-Control': 'no-store' });
}

export async function onRequestDelete({ request, env }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const id = Number(new URL(request.url).searchParams.get('id'));
  if (!Number.isInteger(id) || id <= 0) return errorJson('Valid ID is required.', 400, 'BAD_REQUEST');

  await env.DB.prepare('DELETE FROM achievements WHERE id = ?').bind(id).run();
  await bumpContentVersion(env.DB);
  return json({ ok: true }, 200, { 'Cache-Control': 'no-store' });
}
