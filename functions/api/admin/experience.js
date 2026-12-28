import { errorJson, json, readJsonBody } from '../../lib/http.js';
import { bumpContentVersion, getClientIp, logAudit, requireAdmin } from '../../lib/auth.js';
import { normalizeAlign, parseJsonArray, sanitizeText, validatePublishStatus } from '../../lib/validation.js';

export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;

  const { results } = await env.DB.prepare(
    'SELECT * FROM experience ORDER BY display_order ASC, id ASC'
  ).all();

  return json(
    {
      ok: true,
      experience: (results || []).map((r) => ({
        ...r,
        responsibilities: parseJsonArray(r.responsibilities_json, []),
      })),
    },
    200,
    { 'Cache-Control': 'no-store' }
  );
}

export async function onRequestPost({ request, env }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.error, 400, 'INVALID_BODY');
  const d = body.data;

  const roleTitle = sanitizeText(d.role_title, 200);
  const organization = sanitizeText(d.organization, 200);
  const period = sanitizeText(d.period, 100);
  if (!roleTitle || !organization || !period) {
    return errorJson('Role title, organization, and period are required.', 400, 'VALIDATION_ERROR');
  }

  const responsibilities = Array.isArray(d.responsibilities)
    ? d.responsibilities.map((r) => sanitizeText(r, 300)).filter(Boolean)
    : [];

  const res = await env.DB.prepare(
    `INSERT INTO experience (
      role_title, organization, mode, period, start_date, end_date, status_label,
      responsibilities_json, description_align, publish_status, display_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      roleTitle,
      organization,
      sanitizeText(d.mode, 100),
      period,
      sanitizeText(d.start_date, 50),
      sanitizeText(d.end_date, 50),
      sanitizeText(d.status_label, 100),
      JSON.stringify(responsibilities),
      normalizeAlign(d.description_align),
      validatePublishStatus(d.publish_status, 'published'),
      Number(d.display_order || 0)
    )
    .run();

  await logAudit(env.DB, {
    userId: auth.session.user_id,
    action: 'create_experience',
    entityType: 'experience',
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

  const roleTitle = sanitizeText(d.role_title, 200);
  const organization = sanitizeText(d.organization, 200);
  const period = sanitizeText(d.period, 100);
  if (!roleTitle || !organization || !period) {
    return errorJson('Role title, organization, and period are required.', 400, 'VALIDATION_ERROR');
  }

  const responsibilities = Array.isArray(d.responsibilities)
    ? d.responsibilities.map((r) => sanitizeText(r, 300)).filter(Boolean)
    : [];

  await env.DB.prepare(
    `UPDATE experience SET
      role_title = ?, organization = ?, mode = ?, period = ?, start_date = ?,
      end_date = ?, status_label = ?, responsibilities_json = ?, description_align = ?, publish_status = ?,
      display_order = ?, updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(
      roleTitle,
      organization,
      sanitizeText(d.mode, 100),
      period,
      sanitizeText(d.start_date, 50),
      sanitizeText(d.end_date, 50),
      sanitizeText(d.status_label, 100),
      JSON.stringify(responsibilities),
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

  await env.DB.prepare('DELETE FROM experience WHERE id = ?').bind(id).run();
  await logAudit(env.DB, {
    userId: auth.session.user_id,
    action: 'delete_experience',
    entityType: 'experience',
    entityId: id,
    ipAddress: getClientIp(request),
  });
  await bumpContentVersion(env.DB);
  return json({ ok: true }, 200, { 'Cache-Control': 'no-store' });
}
