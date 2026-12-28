import { errorJson, json, readJsonBody } from '../../lib/http.js';
import { bumpContentVersion, getClientIp, logAudit, requireAdmin } from '../../lib/auth.js';
import {
  ensureUniqueSlug,
  isValidHttpUrl,
  normalizeAlign,
  sanitizeText,
  validatePublishStatus,
} from '../../lib/validation.js';

export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;

  const { results } = await env.DB.prepare(
    'SELECT * FROM research ORDER BY display_order ASC, id ASC'
  ).all();
  return json({ ok: true, research: results || [] }, 200, { 'Cache-Control': 'no-store' });
}

export async function onRequestPost({ request, env }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.error, 400, 'INVALID_BODY');
  const d = body.data;

  const title = sanitizeText(d.title, 250);
  if (!title) return errorJson('Research title is required.', 400, 'VALIDATION_ERROR');
  const pubUrl = sanitizeText(d.publication_url, 500);
  if (!isValidHttpUrl(pubUrl)) {
    return errorJson('Publication URL must use http:// or https://.', 400, 'VALIDATION_ERROR');
  }

  const slug = await ensureUniqueSlug(env.DB, 'research', title);
  const res = await env.DB.prepare(
    `INSERT INTO research (
      slug, title, category, summary, summary_align, methodology, dataset, status_label,
      publication_venue, publication_url, is_published_paper, publish_status, display_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      slug,
      title,
      sanitizeText(d.category, 120),
      sanitizeText(d.summary, 3000),
      normalizeAlign(d.summary_align),
      sanitizeText(d.methodology, 3000),
      sanitizeText(d.dataset, 300),
      sanitizeText(d.status_label || 'Ongoing Research', 80),
      sanitizeText(d.publication_venue, 200),
      pubUrl,
      d.is_published_paper ? 1 : 0,
      validatePublishStatus(d.publish_status, 'draft'),
      Number(d.display_order || 0)
    )
    .run();

  await logAudit(env.DB, {
    userId: auth.session.user_id,
    action: 'create_research',
    entityType: 'research',
    entityId: res.meta.last_row_id,
    ipAddress: getClientIp(request),
  });

  await bumpContentVersion(env.DB);
  return json({ ok: true, id: res.meta.last_row_id, slug }, 201, { 'Cache-Control': 'no-store' });
}

export async function onRequestPut({ request, env }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.error, 400, 'INVALID_BODY');
  const d = body.data;
  const id = Number(d.id);
  if (!Number.isInteger(id) || id <= 0) return errorJson('Valid ID is required.', 400, 'BAD_REQUEST');

  const title = sanitizeText(d.title, 250);
  if (!title) return errorJson('Research title is required.', 400, 'VALIDATION_ERROR');
  const pubUrl = sanitizeText(d.publication_url, 500);
  if (!isValidHttpUrl(pubUrl)) {
    return errorJson('Publication URL must use http:// or https://.', 400, 'VALIDATION_ERROR');
  }

  await env.DB.prepare(
    `UPDATE research SET
      title = ?, category = ?, summary = ?, summary_align = ?, methodology = ?, dataset = ?,
      status_label = ?, publication_venue = ?, publication_url = ?,
      is_published_paper = ?, publish_status = ?, display_order = ?, updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(
      title,
      sanitizeText(d.category, 120),
      sanitizeText(d.summary, 3000),
      normalizeAlign(d.summary_align),
      sanitizeText(d.methodology, 3000),
      sanitizeText(d.dataset, 300),
      sanitizeText(d.status_label || 'Ongoing Research', 80),
      sanitizeText(d.publication_venue, 200),
      pubUrl,
      d.is_published_paper ? 1 : 0,
      validatePublishStatus(d.publish_status, 'draft'),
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

  await env.DB.prepare('DELETE FROM research WHERE id = ?').bind(id).run();
  await bumpContentVersion(env.DB);
  return json({ ok: true }, 200, { 'Cache-Control': 'no-store' });
}
