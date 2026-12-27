import { errorJson, json, readJsonBody } from '../../../../lib/http.js';
import { bumpContentVersion, getClientIp, logAudit, requireAdmin } from '../../../../lib/auth.js';
import { sanitizeText } from '../../../../lib/validation.js';

export async function onRequestGet({ request, env, params }) {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;

  const projectId = Number(params.id);
  if (!Number.isInteger(projectId) || projectId <= 0) {
    return errorJson('Invalid project ID.', 400, 'BAD_REQUEST');
  }

  const project = await env.DB.prepare(
    'SELECT id, thumbnail_media_id FROM projects WHERE id = ? LIMIT 1'
  )
    .bind(projectId)
    .first();
  if (!project) return errorJson('Project not found.', 404, 'NOT_FOUND');

  const { results } = await env.DB.prepare(
    `SELECT pm.id, pm.project_id, pm.media_id, pm.caption, pm.alt_text,
            pm.is_cover, pm.display_order, m.original_name, m.mime_type, m.size_bytes
     FROM project_media pm
     INNER JOIN media m ON m.id = pm.media_id
     WHERE pm.project_id = ?
     ORDER BY pm.display_order ASC, pm.id ASC`
  )
    .bind(projectId)
    .all();

  const gallery = (results || []).map((r) => ({
    ...r,
    is_cover: Boolean(r.is_cover || project.thumbnail_media_id === r.media_id),
    url: `/api/media/${r.media_id}`,
  }));

  return json(
    {
      ok: true,
      cover_media_id: project.thumbnail_media_id,
      cover_url: project.thumbnail_media_id ? `/api/media/${project.thumbnail_media_id}` : null,
      gallery,
    },
    200,
    { 'Cache-Control': 'no-store' }
  );
}

export async function onRequestPost({ request, env, params }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const projectId = Number(params.id);
  if (!Number.isInteger(projectId) || projectId <= 0) {
    return errorJson('Invalid project ID.', 400, 'BAD_REQUEST');
  }

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.error, 400, 'INVALID_BODY');
  const d = body.data;

  const mediaId = Number(d.media_id);
  if (!Number.isInteger(mediaId) || mediaId <= 0) {
    return errorJson('Valid media_id is required.', 400, 'VALIDATION_ERROR');
  }

  const mediaRow = await env.DB.prepare('SELECT id, mime_type FROM media WHERE id = ? LIMIT 1')
    .bind(mediaId)
    .first();
  if (!mediaRow || !mediaRow.mime_type.startsWith('image/')) {
    return errorJson('Project image must be an uploaded JPEG, PNG, or WebP image.', 400, 'VALIDATION_ERROR');
  }

  // Ensure project image is publicly readable when project is published
  await env.DB.prepare('UPDATE media SET is_private = 0 WHERE id = ?').bind(mediaId).run();

  const isCover = Boolean(d.is_cover);
  const altText = sanitizeText(d.alt_text, 300);
  const caption = sanitizeText(d.caption, 300);

  if (isCover) {
    await env.DB.batch([
      env.DB.prepare('UPDATE project_media SET is_cover = 0 WHERE project_id = ?').bind(projectId),
      env.DB.prepare("UPDATE projects SET thumbnail_media_id = ?, updated_at = datetime('now') WHERE id = ?").bind(mediaId, projectId),
    ]);
  }

  // Prevent duplicate (project_id, media_id) in gallery
  const existing = await env.DB.prepare(
    'SELECT id FROM project_media WHERE project_id = ? AND media_id = ? LIMIT 1'
  )
    .bind(projectId, mediaId)
    .first();

  let imageId = existing?.id || null;
  if (existing) {
    await env.DB.prepare(
      "UPDATE project_media SET is_cover = ?, alt_text = ?, caption = ?, updated_at = datetime('now') WHERE id = ?"
    )
      .bind(isCover ? 1 : 0, altText, caption, existing.id)
      .run();
  } else if (!isCover || d.add_to_gallery !== false) {
    const maxOrder = await env.DB.prepare(
      'SELECT COALESCE(MAX(display_order), 0) AS m FROM project_media WHERE project_id = ?'
    )
      .bind(projectId)
      .first();
    const res = await env.DB.prepare(
      'INSERT INTO project_media (project_id, media_id, caption, alt_text, is_cover, display_order) VALUES (?, ?, ?, ?, ?, ?)'
    )
      .bind(projectId, mediaId, caption, altText, isCover ? 1 : 0, (maxOrder?.m || 0) + 1)
      .run();
    imageId = res.meta.last_row_id;
  }

  await logAudit(env.DB, {
    userId: auth.session.user_id,
    action: isCover ? 'set_project_cover' : 'add_project_image',
    entityType: 'project_media',
    entityId: imageId || mediaId,
    details: { projectId, mediaId, isCover },
    ipAddress: getClientIp(request),
  });
  await bumpContentVersion(env.DB);

  return json({ ok: true, id: imageId, media_id: mediaId, is_cover: isCover }, 201, {
    'Cache-Control': 'no-store',
  });
}

export async function onRequestPatch({ request, env, params }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const projectId = Number(params.id);
  if (!Number.isInteger(projectId) || projectId <= 0) {
    return errorJson('Invalid project ID.', 400, 'BAD_REQUEST');
  }

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.error, 400, 'INVALID_BODY');
  const d = body.data;

  // 1. Reorder gallery
  if (Array.isArray(d.order)) {
    const batch = d.order
      .map((rawId, idx) => {
        const pmId = Number(rawId);
        if (!Number.isInteger(pmId) || pmId <= 0) return null;
        return env.DB.prepare(
          "UPDATE project_media SET display_order = ?, updated_at = datetime('now') WHERE id = ? AND project_id = ?"
        ).bind(idx + 1, pmId, projectId);
      })
      .filter(Boolean);
    if (batch.length > 0) await env.DB.batch(batch);
  }

  // 2. Remove cover
  if (d.remove_cover === true) {
    await env.DB.batch([
      env.DB.prepare('UPDATE project_media SET is_cover = 0 WHERE project_id = ?').bind(projectId),
      env.DB.prepare("UPDATE projects SET thumbnail_media_id = NULL, updated_at = datetime('now') WHERE id = ?").bind(projectId),
    ]);
  }

  // 3. Promote existing gallery image as cover
  if (d.cover_media_id !== undefined && d.cover_media_id !== null) {
    const coverMediaId = Number(d.cover_media_id);
    if (Number.isInteger(coverMediaId) && coverMediaId > 0) {
      await env.DB.batch([
        env.DB.prepare('UPDATE project_media SET is_cover = 0 WHERE project_id = ?').bind(projectId),
        env.DB.prepare('UPDATE project_media SET is_cover = 1 WHERE project_id = ? AND media_id = ?').bind(projectId, coverMediaId),
        env.DB.prepare("UPDATE projects SET thumbnail_media_id = ?, updated_at = datetime('now') WHERE id = ?").bind(coverMediaId, projectId),
      ]);
    }
  }

  // 4. Update alt_text, caption, or replace media_id on an existing gallery item
  if (d.project_media_id) {
    const pmId = Number(d.project_media_id);
    const updates = [];
    const binds = [];
    if (d.alt_text !== undefined) {
      updates.push('alt_text = ?');
      binds.push(sanitizeText(d.alt_text, 300));
    }
    if (d.caption !== undefined) {
      updates.push('caption = ?');
      binds.push(sanitizeText(d.caption, 300));
    }
    if (d.new_media_id) {
      updates.push('media_id = ?');
      binds.push(Number(d.new_media_id));
    }
    if (updates.length > 0) {
      updates.push("updated_at = datetime('now')");
      binds.push(pmId, projectId);
      await env.DB.prepare(
        `UPDATE project_media SET ${updates.join(', ')} WHERE id = ? AND project_id = ?`
      )
        .bind(...binds)
        .run();
    }
  }

  await bumpContentVersion(env.DB);
  return json({ ok: true }, 200, { 'Cache-Control': 'no-store' });
}

export async function onRequestDelete({ request, env, params }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const projectId = Number(params.id);
  const imageId = Number(new URL(request.url).searchParams.get('imageId'));
  if (!Number.isInteger(projectId) || projectId <= 0 || !Number.isInteger(imageId) || imageId <= 0) {
    return errorJson('Valid project ID and imageId are required.', 400, 'BAD_REQUEST');
  }

  const row = await env.DB.prepare(
    'SELECT id, media_id, is_cover FROM project_media WHERE id = ? AND project_id = ? LIMIT 1'
  )
    .bind(imageId, projectId)
    .first();

  if (!row) return errorJson('Project image not found.', 404, 'NOT_FOUND');

  await env.DB.prepare('DELETE FROM project_media WHERE id = ?').bind(imageId).run();
  if (row.is_cover) {
    await env.DB.prepare(
      "UPDATE projects SET thumbnail_media_id = NULL, updated_at = datetime('now') WHERE id = ? AND thumbnail_media_id = ?"
    )
      .bind(projectId, row.media_id)
      .run();
  }

  // Safely remove orphaned media row if no longer referenced anywhere
  const [refProj, refPm, refProf, refEdu, refCert, refRes] = await Promise.all([
    env.DB.prepare('SELECT id FROM projects WHERE thumbnail_media_id = ? LIMIT 1').bind(row.media_id).first(),
    env.DB.prepare('SELECT id FROM project_media WHERE media_id = ? LIMIT 1').bind(row.media_id).first(),
    env.DB.prepare('SELECT id FROM profile WHERE portrait_media_id = ? LIMIT 1').bind(row.media_id).first(),
    env.DB.prepare('SELECT id FROM education WHERE logo_media_id = ? OR certificate_media_id = ? LIMIT 1').bind(row.media_id, row.media_id).first(),
    env.DB.prepare('SELECT id FROM certifications WHERE certificate_media_id = ? LIMIT 1').bind(row.media_id).first(),
    env.DB.prepare('SELECT id FROM resume WHERE media_id = ? LIMIT 1').bind(row.media_id).first(),
  ]);
  if (!refProj && !refPm && !refProf && !refEdu && !refCert && !refRes) {
    await env.DB.prepare('DELETE FROM media WHERE id = ?').bind(row.media_id).run();
  }

  await logAudit(env.DB, {
    userId: auth.session.user_id,
    action: 'delete_project_image',
    entityType: 'project_media',
    entityId: imageId,
    ipAddress: getClientIp(request),
  });
  await bumpContentVersion(env.DB);

  return json({ ok: true, deleted: imageId }, 200, { 'Cache-Control': 'no-store' });
}
