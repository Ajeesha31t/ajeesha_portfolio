import { errorJson, json, readJsonBody } from '../../lib/http.js';
import { getClientIp, logAudit, requireAdmin } from '../../lib/auth.js';
import { sanitizeText, validateFileUpload } from '../../lib/validation.js';

function uint8ToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToUint8(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;

  const { results } = await env.DB.prepare(
    `SELECT id, filename, original_name, mime_type, size_bytes, width, height,
            alt_text, is_private, created_at, updated_at
     FROM media
     ORDER BY id DESC`
  ).all();

  const media = (results || []).map((m) => ({
    ...m,
    is_private: Boolean(m.is_private),
    url: `/api/media/${m.id}`,
  }));

  return json({ ok: true, media }, 200, { 'Cache-Control': 'no-store' });
}

export async function onRequestPost({ request, env }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const contentType = (request.headers.get('Content-Type') || '').toLowerCase();
  let originalName = 'upload';
  let mimeType = '';
  let bytes = null;
  let altText = '';
  let isPrivate = 0;
  let width = null;
  let height = null;

  if (contentType.includes('multipart/form-data')) {
    const form = await request.formData();
    const file = form.get('file');
    if (!file || typeof file === 'string') {
      return errorJson('File field is required.', 400, 'VALIDATION_ERROR');
    }
    originalName = sanitizeText(file.name || 'upload', 200);
    mimeType = sanitizeText(file.type || '', 100).toLowerCase();
    bytes = new Uint8Array(await file.arrayBuffer());
    altText = sanitizeText(form.get('alt_text') || '', 300);
    isPrivate = form.get('is_private') === 'true' || form.get('is_private') === '1' ? 1 : 0;
    width = form.get('width') ? Number(form.get('width')) : null;
    height = form.get('height') ? Number(form.get('height')) : null;
  } else if (contentType.includes('application/json')) {
    const body = await readJsonBody(request);
    if (!body.ok) return errorJson(body.error, 400, 'INVALID_BODY');
    originalName = sanitizeText(body.data.original_name || body.data.filename || 'upload', 200);
    mimeType = sanitizeText(body.data.mime_type || '', 100).toLowerCase();
    altText = sanitizeText(body.data.alt_text || '', 300);
    isPrivate = body.data.is_private ? 1 : 0;
    width = body.data.width ? Number(body.data.width) : null;
    height = body.data.height ? Number(body.data.height) : null;
    try {
      bytes = base64ToUint8(String(body.data.data_base64 || ''));
    } catch {
      return errorJson('Invalid base64 payload.', 400, 'VALIDATION_ERROR');
    }
  } else {
    return errorJson('Expected multipart/form-data or application/json.', 415, 'UNSUPPORTED_MEDIA');
  }

  const check = validateFileUpload({ originalName, mimeType, bytes });
  if (!check.ok) {
    return errorJson(check.error, check.status, 'UPLOAD_VALIDATION_FAILED');
  }

  let dataBase64 = '';
  let blobUrl = '';
  let storageProvider = 'db';

  if (!isPrivate && env.MEDIA_STORE) {
    const uploaded = await env.MEDIA_STORE.put(check.safeFilename, bytes, check.mimeType);
    blobUrl = uploaded.url;
    storageProvider = uploaded.provider;
  } else {
    dataBase64 = uint8ToBase64(bytes);
  }

  const res = await env.DB.prepare(
    `INSERT INTO media (filename, original_name, mime_type, size_bytes, width, height, alt_text, is_private, data_base64, blob_url, storage_provider)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      check.safeFilename,
      originalName,
      check.mimeType,
      check.sizeBytes,
      width,
      height,
      altText,
      isPrivate,
      dataBase64,
      blobUrl,
      storageProvider
    )
    .run();

  const mediaId = res.meta.last_row_id;
  await logAudit(env.DB, {
    userId: auth.session.user_id,
    action: 'upload_media',
    entityType: 'media',
    entityId: mediaId,
    details: { filename: check.safeFilename, mimeType: check.mimeType, sizeBytes: check.sizeBytes },
    ipAddress: getClientIp(request),
  });

  return json(
    {
      ok: true,
      id: mediaId,
      filename: check.safeFilename,
      mime_type: check.mimeType,
      size_bytes: check.sizeBytes,
      is_private: Boolean(isPrivate),
      url: `/api/media/${mediaId}`,
    },
    201,
    { 'Cache-Control': 'no-store' }
  );
}

export async function onRequestPatch({ request, env }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.error, 400, 'INVALID_BODY');
  const id = Number(body.data.id);
  if (!Number.isInteger(id) || id <= 0) return errorJson('Valid media ID is required.', 400, 'BAD_REQUEST');

  const updates = [];
  const binds = [];
  if (body.data.alt_text !== undefined) {
    updates.push('alt_text = ?');
    binds.push(sanitizeText(body.data.alt_text, 300));
  }
  if (body.data.is_private !== undefined) {
    const nextPrivate = body.data.is_private ? 1 : 0;
    updates.push('is_private = ?');
    binds.push(nextPrivate);
    if (nextPrivate === 1 && env.MEDIA_STORE) {
      const existing = await env.DB.prepare('SELECT blob_url, data_base64 FROM media WHERE id = ? LIMIT 1')
        .bind(id)
        .first();
      if (existing?.blob_url && !existing.data_base64) {
        const rawBytes = await env.MEDIA_STORE.get(existing.blob_url);
        updates.push('data_base64 = ?', "blob_url = ''", "storage_provider = 'db'");
        binds.push(uint8ToBase64(rawBytes));
        await env.MEDIA_STORE.del(existing.blob_url);
      }
    }
  }
  if (updates.length === 0) {
    return errorJson('No valid fields to update.', 400, 'VALIDATION_ERROR');
  }
  updates.push("updated_at = datetime('now')");
  binds.push(id);

  await env.DB.prepare(`UPDATE media SET ${updates.join(', ')} WHERE id = ?`).bind(...binds).run();
  return json({ ok: true }, 200, { 'Cache-Control': 'no-store' });
}

export async function onRequestDelete({ request, env }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const id = Number(new URL(request.url).searchParams.get('id'));
  if (!Number.isInteger(id) || id <= 0) return errorJson('Valid media ID is required.', 400, 'BAD_REQUEST');

  const existing = await env.DB.prepare('SELECT blob_url FROM media WHERE id = ? LIMIT 1').bind(id).first();
  await env.DB.prepare('DELETE FROM media WHERE id = ?').bind(id).run();
  if (existing?.blob_url && env.MEDIA_STORE) {
    await env.MEDIA_STORE.del(existing.blob_url);
  }
  await logAudit(env.DB, {
    userId: auth.session.user_id,
    action: 'delete_media',
    entityType: 'media',
    entityId: id,
    ipAddress: getClientIp(request),
  });
  return json({ ok: true, deleted: id }, 200, { 'Cache-Control': 'no-store' });
}
