import { errorJson, json, readJsonBody } from '../../lib/http.js';
import { bumpContentVersion, getClientIp, logAudit, requireAdmin } from '../../lib/auth.js';
import { sanitizeText } from '../../lib/validation.js';

function uint8ToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function moveMediaOutOfPublicBlob(env, mediaId) {
  if (!env.MEDIA_STORE) return;
  const row = await env.DB.prepare('SELECT id, blob_url, data_base64 FROM media WHERE id = ? LIMIT 1')
    .bind(mediaId)
    .first();
  if (row?.blob_url && !row.data_base64) {
    const rawBytes = await env.MEDIA_STORE.get(row.blob_url);
    await env.DB.prepare(
      "UPDATE media SET data_base64 = ?, blob_url = '', storage_provider = 'db', updated_at = datetime('now') WHERE id = ?"
    )
      .bind(uint8ToBase64(rawBytes), mediaId)
      .run();
    await env.MEDIA_STORE.del(row.blob_url);
  }
}

export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;

  const { results } = await env.DB.prepare(
    `SELECT r.*, m.filename, m.original_name, m.size_bytes, m.is_private
     FROM resume r
     INNER JOIN media m ON m.id = r.media_id
     ORDER BY r.id DESC`
  ).all();

  return json(
    {
      ok: true,
      resumes: (results || []).map((r) => ({
        ...r,
        is_public: Boolean(r.is_public),
        is_private: Boolean(r.is_private),
        url: `/api/media/${r.media_id}`,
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

  const mediaId = Number(d.media_id);
  const title = sanitizeText(d.title || 'Ajeesha A. Resume', 150);
  if (!Number.isInteger(mediaId) || mediaId <= 0) {
    return errorJson('Valid media_id for PDF resume is required.', 400, 'VALIDATION_ERROR');
  }

  const mediaRow = await env.DB.prepare('SELECT id, mime_type FROM media WHERE id = ? LIMIT 1')
    .bind(mediaId)
    .first();
  if (!mediaRow || mediaRow.mime_type !== 'application/pdf') {
    return errorJson('Resume media must be an existing PDF file.', 400, 'VALIDATION_ERROR');
  }

  const isPublic = d.is_public ? 1 : 0;
  if (isPublic) {
    // Unpublish any previous public resume & mark its media private before publishing the new one
    await env.DB.batch([
      env.DB.prepare(
        'UPDATE media SET is_private = 1 WHERE id IN (SELECT media_id FROM resume WHERE media_id != ?)'
      ).bind(mediaId),
      env.DB.prepare('UPDATE resume SET is_public = 0'),
      env.DB.prepare('UPDATE media SET is_private = 0 WHERE id = ?').bind(mediaId),
      env.DB.prepare(
        "INSERT OR REPLACE INTO site_settings (key, value, updated_at) VALUES ('show_resume_public', 'true', datetime('now'))"
      ),
    ]);
  } else {
    await env.DB.prepare('UPDATE media SET is_private = 1 WHERE id = ?').bind(mediaId).run();
  }

  const res = await env.DB.prepare(
    'INSERT INTO resume (title, media_id, is_public, version_label) VALUES (?, ?, ?, ?)'
  )
    .bind(title, mediaId, isPublic, sanitizeText(d.version_label || 'v1.0', 40))
    .run();

  await logAudit(env.DB, {
    userId: auth.session.user_id,
    action: 'save_resume',
    entityType: 'resume',
    entityId: res.meta.last_row_id,
    details: { isPublic },
    ipAddress: getClientIp(request),
  });

  await bumpContentVersion(env.DB);
  return json({ ok: true, id: res.meta.last_row_id }, 201, { 'Cache-Control': 'no-store' });
}

export async function onRequestPatch({ request, env }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.error, 400, 'INVALID_BODY');
  const id = Number(body.data.id);
  if (!Number.isInteger(id) || id <= 0) return errorJson('Valid ID is required.', 400, 'BAD_REQUEST');

  const row = await env.DB.prepare('SELECT id, media_id FROM resume WHERE id = ? LIMIT 1').bind(id).first();
  if (!row) return errorJson('Resume record not found.', 404, 'NOT_FOUND');

  const isPublic = body.data.is_public ? 1 : 0;
  if (isPublic) {
    await env.DB.batch([
      env.DB.prepare(
        'UPDATE media SET is_private = 1 WHERE id IN (SELECT media_id FROM resume WHERE id != ?)'
      ).bind(id),
      env.DB.prepare('UPDATE resume SET is_public = 0 WHERE id != ?').bind(id),
      env.DB.prepare("UPDATE resume SET is_public = 1, updated_at = datetime('now') WHERE id = ?").bind(id),
      env.DB.prepare('UPDATE media SET is_private = 0 WHERE id = ?').bind(row.media_id),
      env.DB.prepare(
        "INSERT OR REPLACE INTO site_settings (key, value, updated_at) VALUES ('show_resume_public', 'true', datetime('now'))"
      ),
    ]);
  } else {
    await env.DB.batch([
      env.DB.prepare("UPDATE resume SET is_public = 0, updated_at = datetime('now') WHERE id = ?").bind(id),
      env.DB.prepare('UPDATE media SET is_private = 1 WHERE id = ?').bind(row.media_id),
      env.DB.prepare(
        "INSERT OR REPLACE INTO site_settings (key, value, updated_at) VALUES ('show_resume_public', 'false', datetime('now'))"
      ),
    ]);
    await moveMediaOutOfPublicBlob(env, row.media_id);
  }

  await bumpContentVersion(env.DB);
  return json({ ok: true }, 200, { 'Cache-Control': 'no-store' });
}

export async function onRequestDelete({ request, env }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const id = Number(new URL(request.url).searchParams.get('id'));
  if (!Number.isInteger(id) || id <= 0) return errorJson('Valid ID is required.', 400, 'BAD_REQUEST');

  await env.DB.prepare('DELETE FROM resume WHERE id = ?').bind(id).run();
  await bumpContentVersion(env.DB);
  return json({ ok: true }, 200, { 'Cache-Control': 'no-store' });
}
