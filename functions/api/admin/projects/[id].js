import { errorJson, json, readJsonBody } from '../../../lib/http.js';
import { bumpContentVersion, getClientIp, logAudit, requireAdmin } from '../../../lib/auth.js';
import {
  ensureUniqueSlug,
  isValidHttpUrl,
  normalizeAlign,
  parseJsonArray,
  sanitizeText,
  validatePublishStatus,
} from '../../../lib/validation.js';

export async function onRequestGet({ request, env, params }) {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;

  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) return errorJson('Invalid project ID.', 400, 'BAD_REQUEST');

  const project = await env.DB.prepare('SELECT * FROM projects WHERE id = ? LIMIT 1').bind(id).first();
  if (!project) return errorJson('Project not found.', 404, 'NOT_FOUND');

  const [techs, metrics, media] = await Promise.all([
    env.DB.prepare('SELECT * FROM project_technologies WHERE project_id = ? ORDER BY display_order ASC').bind(id).all(),
    env.DB.prepare('SELECT * FROM project_metrics WHERE project_id = ? ORDER BY display_order ASC').bind(id).all(),
    env.DB.prepare('SELECT * FROM project_media WHERE project_id = ? ORDER BY display_order ASC').bind(id).all(),
  ]);

  return json(
    {
      ok: true,
      project: {
        ...project,
        features: parseJsonArray(project.features_json, []),
        is_featured: Boolean(project.is_featured),
        technologies: (techs.results || []).map((t) => t.technology_name),
        metrics: metrics.results || [],
        screenshots: media.results || [],
      },
    },
    200,
    { 'Cache-Control': 'no-store' }
  );
}

export async function onRequestPut({ request, env, params }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) return errorJson('Invalid project ID.', 400, 'BAD_REQUEST');

  const existing = await env.DB.prepare('SELECT id, slug FROM projects WHERE id = ? LIMIT 1').bind(id).first();
  if (!existing) return errorJson('Project not found.', 404, 'NOT_FOUND');

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.error, 400, 'INVALID_BODY');

  const d = body.data;
  const title = sanitizeText(d.title, 200);
  const category = sanitizeText(d.category, 120);
  if (!title || !category) {
    return errorJson('Project title and category are required.', 400, 'VALIDATION_ERROR');
  }

  const githubUrl = sanitizeText(d.github_url, 500);
  const liveDemoUrl = sanitizeText(d.live_demo_url, 500);
  const demoVideoUrl = sanitizeText(d.demo_video_url, 500);
  if (!isValidHttpUrl(githubUrl) || !isValidHttpUrl(liveDemoUrl) || !isValidHttpUrl(demoVideoUrl)) {
    return errorJson('Project URLs must use http:// or https://.', 400, 'VALIDATION_ERROR');
  }

  const slug = await ensureUniqueSlug(env.DB, 'projects', d.slug ? String(d.slug) : existing.slug, id);
  const publishStatus = validatePublishStatus(d.publish_status, 'draft');
  const features = Array.isArray(d.features)
    ? d.features.map((f) => sanitizeText(f, 200)).filter(Boolean)
    : [];

  await env.DB.prepare(
    `UPDATE projects SET
      slug = ?, title = ?, category = ?, short_summary = ?, short_summary_align = ?,
      overview = ?, overview_align = ?, problem_statement = ?, problem_statement_align = ?,
      proposed_solution = ?, proposed_solution_align = ?, dataset = ?, features_json = ?,
      github_url = ?, live_demo_url = ?, demo_video_url = ?, hackathon_name = ?,
      collaboration_note = ?, sample_prediction = ?, project_status = ?,
      thumbnail_media_id = ?, publish_status = ?, is_featured = ?, display_order = ?,
      updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(
      slug,
      title,
      category,
      sanitizeText(d.short_summary, 400),
      normalizeAlign(d.short_summary_align),
      sanitizeText(d.overview, 5000),
      normalizeAlign(d.overview_align),
      sanitizeText(d.problem_statement, 3000),
      normalizeAlign(d.problem_statement_align),
      sanitizeText(d.proposed_solution, 3000),
      normalizeAlign(d.proposed_solution_align),
      sanitizeText(d.dataset, 500),
      JSON.stringify(features),
      githubUrl,
      liveDemoUrl,
      demoVideoUrl,
      sanitizeText(d.hackathon_name, 200),
      sanitizeText(d.collaboration_note, 500),
      sanitizeText(d.sample_prediction, 300),
      sanitizeText(d.project_status || 'Developed', 80),
      d.thumbnail_media_id ? Number(d.thumbnail_media_id) : null,
      publishStatus,
      d.is_featured ? 1 : 0,
      Number.isFinite(Number(d.display_order)) ? Number(d.display_order) : 0,
      id
    )
    .run();

  // Replace child technologies and metrics atomically if arrays are provided
  const batch = [];
  if (Array.isArray(d.technologies)) {
    batch.push(env.DB.prepare('DELETE FROM project_technologies WHERE project_id = ?').bind(id));
    d.technologies.forEach((tech, idx) => {
      const name = sanitizeText(tech, 80);
      if (name) {
        batch.push(
          env.DB.prepare(
            'INSERT INTO project_technologies (project_id, technology_name, display_order) VALUES (?, ?, ?)'
          ).bind(id, name, idx + 1)
        );
      }
    });
  }
  if (Array.isArray(d.metrics)) {
    batch.push(env.DB.prepare('DELETE FROM project_metrics WHERE project_id = ?').bind(id));
    d.metrics.forEach((m, idx) => {
      const label = sanitizeText(m?.metric_label, 120);
      const value = sanitizeText(m?.metric_value, 120);
      if (label && value) {
        batch.push(
          env.DB.prepare(
            'INSERT INTO project_metrics (project_id, metric_label, metric_value, metric_note, display_order) VALUES (?, ?, ?, ?, ?)'
          ).bind(id, label, value, sanitizeText(m?.metric_note, 200), idx + 1)
        );
      }
    });
  }
  if (Array.isArray(d.screenshot_media_ids)) {
    batch.push(env.DB.prepare('DELETE FROM project_media WHERE project_id = ?').bind(id));
    d.screenshot_media_ids.forEach((mid, idx) => {
      const mediaId = Number(mid);
      if (Number.isInteger(mediaId) && mediaId > 0) {
        batch.push(
          env.DB.prepare(
            'INSERT INTO project_media (project_id, media_id, caption, display_order) VALUES (?, ?, ?, ?)'
          ).bind(id, mediaId, '', idx + 1)
        );
      }
    });
  }
  if (batch.length > 0) {
    await env.DB.batch(batch);
  }

  await logAudit(env.DB, {
    userId: auth.session.user_id,
    action: 'update_project',
    entityType: 'projects',
    entityId: id,
    details: { title, slug, publishStatus },
    ipAddress: getClientIp(request),
  });

  await bumpContentVersion(env.DB);
  return json({ ok: true, id, slug, publish_status: publishStatus }, 200, {
    'Cache-Control': 'no-store',
  });
}

export async function onRequestPatch({ request, env, params }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) return errorJson('Invalid project ID.', 400, 'BAD_REQUEST');

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.error, 400, 'INVALID_BODY');

  const updates = [];
  const binds = [];

  if (body.data.publish_status !== undefined) {
    updates.push('publish_status = ?');
    binds.push(validatePublishStatus(body.data.publish_status, 'draft'));
  }
  if (body.data.display_order !== undefined && Number.isFinite(Number(body.data.display_order))) {
    updates.push('display_order = ?');
    binds.push(Number(body.data.display_order));
  }
  if (body.data.is_featured !== undefined) {
    updates.push('is_featured = ?');
    binds.push(body.data.is_featured ? 1 : 0);
  }

  if (updates.length === 0) {
    return errorJson('No valid fields to update.', 400, 'VALIDATION_ERROR');
  }

  updates.push("updated_at = datetime('now')");
  binds.push(id);

  await env.DB.prepare(`UPDATE projects SET ${updates.join(', ')} WHERE id = ?`).bind(...binds).run();

  await logAudit(env.DB, {
    userId: auth.session.user_id,
    action: 'patch_project',
    entityType: 'projects',
    entityId: id,
    details: body.data,
    ipAddress: getClientIp(request),
  });

  await bumpContentVersion(env.DB);
  return json({ ok: true }, 200, { 'Cache-Control': 'no-store' });
}

export async function onRequestDelete({ request, env, params }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) return errorJson('Invalid project ID.', 400, 'BAD_REQUEST');

  const res = await env.DB.prepare('DELETE FROM projects WHERE id = ?').bind(id).run();
  if (!res.meta?.changes) return errorJson('Project not found.', 404, 'NOT_FOUND');

  await logAudit(env.DB, {
    userId: auth.session.user_id,
    action: 'delete_project',
    entityType: 'projects',
    entityId: id,
    ipAddress: getClientIp(request),
  });

  await bumpContentVersion(env.DB);
  return json({ ok: true, deleted: id }, 200, { 'Cache-Control': 'no-store' });
}
