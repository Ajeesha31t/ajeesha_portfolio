import { errorJson, json, readJsonBody } from '../../lib/http.js';
import { bumpContentVersion, getClientIp, logAudit, requireAdmin } from '../../lib/auth.js';
import { normalizeAlign, sanitizeText, validatePublishStatus } from '../../lib/validation.js';

export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;

  const { results } = await env.DB.prepare(
    'SELECT * FROM education ORDER BY display_order ASC, id ASC'
  ).all();
  return json({ ok: true, education: results || [] }, 200, { 'Cache-Control': 'no-store' });
}

export async function onRequestPost({ request, env }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.error, 400, 'INVALID_BODY');
  const d = body.data;

  const degree = sanitizeText(d.degree, 200);
  const institution = sanitizeText(d.institution, 250);
  const period = sanitizeText(d.period, 100);
  if (!degree || !institution || !period) {
    return errorJson('Degree, institution, and period are required.', 400, 'VALIDATION_ERROR');
  }

  const res = await env.DB.prepare(
    `INSERT INTO education (
      degree, institution, location, period, status_label, cgpa, percentage,
      graduation_date, logo_media_id, certificate_media_id, description, description_align, publish_status, display_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      degree,
      institution,
      sanitizeText(d.location, 120),
      period,
      sanitizeText(d.status_label, 80),
      sanitizeText(d.cgpa, 30),
      sanitizeText(d.percentage, 30),
      sanitizeText(d.graduation_date, 50),
      d.logo_media_id ? Number(d.logo_media_id) : null,
      d.certificate_media_id ? Number(d.certificate_media_id) : null,
      sanitizeText(d.description, 1000),
      normalizeAlign(d.description_align),
      validatePublishStatus(d.publish_status, 'published'),
      Number(d.display_order || 0)
    )
    .run();

  await logAudit(env.DB, {
    userId: auth.session.user_id,
    action: 'create_education',
    entityType: 'education',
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

  const degree = sanitizeText(d.degree, 200);
  const institution = sanitizeText(d.institution, 250);
  const period = sanitizeText(d.period, 100);
  if (!degree || !institution || !period) {
    return errorJson('Degree, institution, and period are required.', 400, 'VALIDATION_ERROR');
  }

  await env.DB.prepare(
    `UPDATE education SET
      degree = ?, institution = ?, location = ?, period = ?, status_label = ?,
      cgpa = ?, percentage = ?, graduation_date = ?, logo_media_id = ?,
      certificate_media_id = ?, description = ?, description_align = ?, publish_status = ?, display_order = ?,
      updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(
      degree,
      institution,
      sanitizeText(d.location, 120),
      period,
      sanitizeText(d.status_label, 80),
      sanitizeText(d.cgpa, 30),
      sanitizeText(d.percentage, 30),
      sanitizeText(d.graduation_date, 50),
      d.logo_media_id ? Number(d.logo_media_id) : null,
      d.certificate_media_id ? Number(d.certificate_media_id) : null,
      sanitizeText(d.description, 1000),
      normalizeAlign(d.description_align),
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

  await env.DB.prepare('DELETE FROM education WHERE id = ?').bind(id).run();
  await logAudit(env.DB, {
    userId: auth.session.user_id,
    action: 'delete_education',
    entityType: 'education',
    entityId: id,
    ipAddress: getClientIp(request),
  });
  await bumpContentVersion(env.DB);
  return json({ ok: true }, 200, { 'Cache-Control': 'no-store' });
}
