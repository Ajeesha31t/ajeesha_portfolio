import { errorJson, json, readJsonBody } from '../../lib/http.js';
import { bumpContentVersion, getClientIp, logAudit, requireAdmin } from '../../lib/auth.js';
import { sanitizeText } from '../../lib/validation.js';

export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;

  const { results } = await env.DB.prepare('SELECT key, value, updated_at FROM site_settings').all();
  const settings = {};
  for (const r of results || []) settings[r.key] = r.value;
  return json({ ok: true, settings }, 200, { 'Cache-Control': 'no-store' });
}

export async function onRequestPut({ request, env }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.error, 400, 'INVALID_BODY');

  const allowedKeys = new Set([
    'site_title',
    'site_description',
    'opening_animation_enabled',
    'show_resume_public',
    'contact_form_enabled',
    'logo_media_id',
    'logo_width',
    'logo_height',
    'logo_maintain_aspect',
    'logo_alt_text',
    'favicon_media_id',
  ]);

  const batch = [];
  for (const [k, v] of Object.entries(body.data)) {
    if (!allowedKeys.has(k)) continue;
    let val = sanitizeText(v, 500);
    if (k === 'logo_media_id' || k === 'favicon_media_id') {
      if (val !== '') {
        const idNum = Number(val);
        if (!Number.isInteger(idNum) || idNum <= 0) {
          return errorJson(`Invalid ${k}.`, 400, 'VALIDATION_ERROR');
        }
        const mediaRow = await env.DB.prepare(
          'SELECT id, mime_type, is_private FROM media WHERE id = ? LIMIT 1'
        )
          .bind(idNum)
          .first();
        if (!mediaRow || mediaRow.is_private || !String(mediaRow.mime_type).startsWith('image/')) {
          return errorJson('Logo/favicon must be a valid public image.', 400, 'VALIDATION_ERROR');
        }
        val = String(idNum);
      }
    } else if (k === 'logo_width') {
      const n = Number(val);
      val = String(Number.isFinite(n) ? Math.min(240, Math.max(16, Math.round(n))) : 40);
    } else if (k === 'logo_height') {
      const n = Number(val);
      val = String(Number.isFinite(n) ? Math.min(160, Math.max(16, Math.round(n))) : 40);
    } else if (k === 'logo_maintain_aspect') {
      val = val === 'false' || val === false ? 'false' : 'true';
    }
    batch.push(
      env.DB.prepare(
        "INSERT OR REPLACE INTO site_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))"
      ).bind(k, val)
    );
  }

  if (batch.length === 0) {
    return errorJson('No valid settings provided.', 400, 'VALIDATION_ERROR');
  }
  await env.DB.batch(batch);

  await logAudit(env.DB, {
    userId: auth.session.user_id,
    action: 'update_settings',
    entityType: 'site_settings',
    ipAddress: getClientIp(request),
  });

  await bumpContentVersion(env.DB);
  return json({ ok: true, message: 'Settings saved.' }, 200, { 'Cache-Control': 'no-store' });
}
