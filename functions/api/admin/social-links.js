import { errorJson, json, readJsonBody } from '../../lib/http.js';
import { bumpContentVersion, requireAdmin } from '../../lib/auth.js';
import { isValidHref, sanitizeText } from '../../lib/validation.js';

export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;

  const { results } = await env.DB.prepare(
    'SELECT * FROM social_links ORDER BY display_order ASC, id ASC'
  ).all();
  return json({ ok: true, socialLinks: results || [] }, 200, { 'Cache-Control': 'no-store' });
}

export async function onRequestPost({ request, env }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.error, 400, 'INVALID_BODY');
  const d = body.data;

  const platform = sanitizeText(d.platform, 60).toLowerCase();
  const label = sanitizeText(d.label, 80);
  const url = sanitizeText(d.url, 500);
  if (!platform || !label || !url || !isValidHref(url)) {
    return errorJson('Valid platform, label, and safe URL are required.', 400, 'VALIDATION_ERROR');
  }

  const res = await env.DB.prepare(
    `INSERT INTO social_links (platform, label, url, icon_name, is_public, display_order)
     VALUES (?, ?, ?, ?, ?, ?)`
  )
    .bind(
      platform,
      label,
      url,
      sanitizeText(d.icon_name || 'link', 40),
      d.is_public === false ? 0 : 1,
      Number(d.display_order || 0)
    )
    .run();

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

  const label = sanitizeText(d.label, 80);
  const url = sanitizeText(d.url, 500);
  if (!label || !url || !isValidHref(url)) {
    return errorJson('Valid label and safe URL are required.', 400, 'VALIDATION_ERROR');
  }

  await env.DB.prepare(
    `UPDATE social_links SET label = ?, url = ?, icon_name = ?, is_public = ?, display_order = ?, updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(
      label,
      url,
      sanitizeText(d.icon_name || 'link', 40),
      d.is_public === false ? 0 : 1,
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

  await env.DB.prepare('DELETE FROM social_links WHERE id = ?').bind(id).run();
  await bumpContentVersion(env.DB);
  return json({ ok: true }, 200, { 'Cache-Control': 'no-store' });
}
