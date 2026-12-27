import { errorJson, json, readJsonBody } from '../../lib/http.js';
import { bumpContentVersion, getClientIp, logAudit, requireAdmin } from '../../lib/auth.js';
import { ensureUniqueSlug, sanitizeText, validatePublishStatus } from '../../lib/validation.js';

export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;

  const [catRes, skillRes] = await Promise.all([
    env.DB.prepare('SELECT * FROM skill_categories ORDER BY display_order ASC, id ASC').all(),
    env.DB.prepare('SELECT * FROM skills ORDER BY category_id ASC, display_order ASC, id ASC').all(),
  ]);

  return json(
    { ok: true, categories: catRes.results || [], skills: skillRes.results || [] },
    200,
    { 'Cache-Control': 'no-store' }
  );
}

export async function onRequestPost({ request, env }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.error, 400, 'INVALID_BODY');

  const { type } = body.data;
  if (type === 'category') {
    const name = sanitizeText(body.data.name, 100);
    if (!name) return errorJson('Category name is required.', 400, 'VALIDATION_ERROR');
    const slug = await ensureUniqueSlug(env.DB, 'skill_categories', name);
    const res = await env.DB.prepare(
      `INSERT INTO skill_categories (name, slug, description, publish_status, display_order)
       VALUES (?, ?, ?, ?, ?)`
    )
      .bind(
        name,
        slug,
        sanitizeText(body.data.description, 300),
        validatePublishStatus(body.data.publish_status, 'published'),
        Number(body.data.display_order || 0)
      )
      .run();

    await logAudit(env.DB, {
      userId: auth.session.user_id,
      action: 'create_skill_category',
      entityType: 'skill_categories',
      entityId: res.meta.last_row_id,
      ipAddress: getClientIp(request),
    });
    await bumpContentVersion(env.DB);
    return json({ ok: true, id: res.meta.last_row_id, slug }, 201, { 'Cache-Control': 'no-store' });
  }

  const categoryId = Number(body.data.category_id);
  const name = sanitizeText(body.data.name, 100);
  if (!Number.isInteger(categoryId) || categoryId <= 0 || !name) {
    return errorJson('Valid category_id and skill name are required.', 400, 'VALIDATION_ERROR');
  }

  const res = await env.DB.prepare(
    `INSERT INTO skills (category_id, name, description, publish_status, display_order)
     VALUES (?, ?, ?, ?, ?)`
  )
    .bind(
      categoryId,
      name,
      sanitizeText(body.data.description, 300),
      validatePublishStatus(body.data.publish_status, 'published'),
      Number(body.data.display_order || 0)
    )
    .run();

  await logAudit(env.DB, {
    userId: auth.session.user_id,
    action: 'create_skill',
    entityType: 'skills',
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

  const id = Number(body.data.id);
  if (!Number.isInteger(id) || id <= 0) return errorJson('Valid ID is required.', 400, 'BAD_REQUEST');

  if (body.data.type === 'category') {
    const name = sanitizeText(body.data.name, 100);
    if (!name) return errorJson('Category name is required.', 400, 'VALIDATION_ERROR');
    await env.DB.prepare(
      `UPDATE skill_categories
       SET name = ?, description = ?, publish_status = ?, display_order = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
      .bind(
        name,
        sanitizeText(body.data.description, 300),
        validatePublishStatus(body.data.publish_status, 'published'),
        Number(body.data.display_order || 0),
        id
      )
      .run();
    return json({ ok: true }, 200, { 'Cache-Control': 'no-store' });
  }

  const name = sanitizeText(body.data.name, 100);
  const categoryId = Number(body.data.category_id);
  if (!name || !Number.isInteger(categoryId) || categoryId <= 0) {
    return errorJson('Valid category_id and skill name are required.', 400, 'VALIDATION_ERROR');
  }

  await env.DB.prepare(
    `UPDATE skills
     SET category_id = ?, name = ?, description = ?, publish_status = ?, display_order = ?, updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(
      categoryId,
      name,
      sanitizeText(body.data.description, 300),
      validatePublishStatus(body.data.publish_status, 'published'),
      Number(body.data.display_order || 0),
      id
    )
    .run();

  await bumpContentVersion(env.DB);
  return json({ ok: true }, 200, { 'Cache-Control': 'no-store' });
}

export async function onRequestDelete({ request, env }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const id = Number(url.searchParams.get('id'));
  const type = url.searchParams.get('type') || 'skill';
  if (!Number.isInteger(id) || id <= 0) return errorJson('Valid ID is required.', 400, 'BAD_REQUEST');

  const table = type === 'category' ? 'skill_categories' : 'skills';
  await env.DB.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(id).run();
  await logAudit(env.DB, {
    userId: auth.session.user_id,
    action: `delete_${type}`,
    entityType: table,
    entityId: id,
    ipAddress: getClientIp(request),
  });

  return json({ ok: true }, 200, { 'Cache-Control': 'no-store' });
}
