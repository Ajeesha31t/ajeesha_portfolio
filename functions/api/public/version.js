import { json, errorJson } from '../../lib/http.js';

export async function onRequestGet({ env }) {
  try {
    const row = await env.DB.prepare(
      "SELECT value FROM site_settings WHERE key = 'content_version' LIMIT 1"
    ).first();
    return json(
      { ok: true, version: row?.value || '1' },
      200,
      { 'Cache-Control': 'no-store' }
    );
  } catch {
    return errorJson('Failed to check content version.', 500, 'INTERNAL_ERROR');
  }
}
