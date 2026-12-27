import { errorJson, json, readJsonBody } from '../../lib/http.js';
import { bumpContentVersion, getClientIp, logAudit, requireAdmin } from '../../lib/auth.js';

const EXPORT_TABLES = [
  'media',
  'profile',
  'projects',
  'project_metrics',
  'project_technologies',
  'project_media',
  'skill_categories',
  'skills',
  'education',
  'experience',
  'research',
  'certifications',
  'achievements',
  'resume',
  'social_links',
  'contact_messages',
  'site_settings',
];

export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;

  const data = {};
  for (const table of EXPORT_TABLES) {
    const { results } = await env.DB.prepare(`SELECT * FROM ${table}`).all();
    data[table] = results || [];
  }

  await logAudit(env.DB, {
    userId: auth.session.user_id,
    action: 'export_backup',
    entityType: 'backup',
    ipAddress: getClientIp(request),
  });

  return json(
    {
      ok: true,
      exported_at: new Date().toISOString(),
      schema_version: '1.0',
      data,
    },
    200,
    {
      'Cache-Control': 'no-store',
      'Content-Disposition': `attachment; filename="ajeesha-portfolio-backup-${new Date().toISOString().slice(0, 10)}.json"`,
    }
  );
}

export async function onRequestPost({ request, env }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.error, 400, 'INVALID_BODY');

  const payload = body.data?.data;
  if (!payload || typeof payload !== 'object') {
    return errorJson('Backup payload must include a "data" object.', 400, 'VALIDATION_ERROR');
  }

  // Validate required core tables exist in backup
  if (!Array.isArray(payload.profile) || !Array.isArray(payload.projects)) {
    return errorJson('Backup payload is missing required profile or projects arrays.', 400, 'VALIDATION_ERROR');
  }

  // Clear in reverse FK order and re-insert cleanly
  try {
    const deleteOrder = [...EXPORT_TABLES].reverse();
    for (const table of deleteOrder) {
      await env.DB.prepare(`DELETE FROM ${table}`).run();
    }

    for (const table of EXPORT_TABLES) {
      const rows = Array.isArray(payload[table]) ? payload[table] : [];
      for (const row of rows) {
        const cols = Object.keys(row).filter((c) => /^[a-z0-9_]+$/.test(c));
        if (cols.length === 0) continue;
        const placeholders = cols.map(() => '?').join(', ');
        const values = cols.map((c) => (row[c] === undefined ? null : row[c]));
        await env.DB.prepare(
          `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${placeholders})`
        )
          .bind(...values)
          .run();
      }
    }
  } catch (err) {
    return errorJson(`Restore failed: ${err?.message || 'database constraint error'}`, 500, 'RESTORE_FAILED');
  }

  await logAudit(env.DB, {
    userId: auth.session.user_id,
    action: 'restore_backup',
    entityType: 'backup',
    ipAddress: getClientIp(request),
  });

  await bumpContentVersion(env.DB);
  return json({ ok: true, message: 'Backup restored successfully.' }, 200, {
    'Cache-Control': 'no-store',
  });
}
