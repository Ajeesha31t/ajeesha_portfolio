import { errorJson, json, readJsonBody } from '../../lib/http.js';
import { bumpContentVersion, getClientIp, logAudit, requireAdmin } from '../../lib/auth.js';
import { isValidHttpUrl, normalizeAlign, sanitizeText, validatePublishStatus } from '../../lib/validation.js';

export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;

  const { results } = await env.DB.prepare(
    'SELECT * FROM certifications ORDER BY display_order ASC, id ASC'
  ).all();
  return json({ ok: true, certifications: results || [] }, 200, { 'Cache-Control': 'no-store' });
}

export async function onRequestPost({ request, env }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.error, 400, 'INVALID_BODY');
  const d = body.data;

  const title = sanitizeText(d.title, 200);
  const issuer = sanitizeText(d.issuer, 200);
  if (!title || !issuer) {
    return errorJson('Certification title and issuer are required.', 400, 'VALIDATION_ERROR');
  }
  const credentialUrl = sanitizeText(d.credential_url, 500);
  if (!isValidHttpUrl(credentialUrl)) {
    return errorJson('Credential URL must use http:// or https://.', 400, 'VALIDATION_ERROR');
  }

  const res = await env.DB.prepare(
    `INSERT INTO certifications (
      title, issuer, issue_date, credential_id, credential_url,
      certificate_media_id, status_label, description_align, publish_status, display_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      title,
      issuer,
      sanitizeText(d.issue_date, 50),
      sanitizeText(d.credential_id, 120),
      credentialUrl,
      d.certificate_media_id ? Number(d.certificate_media_id) : null,
      sanitizeText(d.status_label || 'Verified', 80),
      normalizeAlign(d.description_align),
      validatePublishStatus(d.publish_status, 'draft'),
      Number(d.display_order || 0)
    )
    .run();

  await logAudit(env.DB, {
    userId: auth.session.user_id,
    action: 'create_certification',
    entityType: 'certifications',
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
  const issuer = sanitizeText(d.issuer, 200);
  if (!title || !issuer) {
    return errorJson('Certification title and issuer are required.', 400, 'VALIDATION_ERROR');
  }
  const credentialUrl = sanitizeText(d.credential_url, 500);
  if (!isValidHttpUrl(credentialUrl)) {
    return errorJson('Credential URL must use http:// or https://.', 400, 'VALIDATION_ERROR');
  }

  await env.DB.prepare(
    `UPDATE certifications SET
      title = ?, issuer = ?, issue_date = ?, credential_id = ?, credential_url = ?,
      certificate_media_id = ?, status_label = ?, description_align = ?, publish_status = ?, display_order = ?,
      updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(
      title,
      issuer,
      sanitizeText(d.issue_date, 50),
      sanitizeText(d.credential_id, 120),
      credentialUrl,
      d.certificate_media_id ? Number(d.certificate_media_id) : null,
      sanitizeText(d.status_label || 'Verified', 80),
      normalizeAlign(d.description_align),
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

  await env.DB.prepare('DELETE FROM certifications WHERE id = ?').bind(id).run();
  await bumpContentVersion(env.DB);
  return json({ ok: true }, 200, { 'Cache-Control': 'no-store' });
}
