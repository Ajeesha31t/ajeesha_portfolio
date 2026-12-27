import { json, errorJson } from '../lib/http.js';

export async function onRequestGet({ env }) {
  try {
    const row = await env.DB.prepare('SELECT 1 AS ok').first();
    return json({ ok: true, database: row && row.ok === 1 ? 'connected' : 'unknown' });
  } catch {
    return errorJson('Database connection unavailable.', 503, 'DB_UNAVAILABLE');
  }
}
