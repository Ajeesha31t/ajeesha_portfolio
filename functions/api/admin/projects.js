import { errorJson, json, readJsonBody } from '../../lib/http.js';
import { bumpContentVersion, getClientIp, logAudit, requireAdmin } from '../../lib/auth.js';
import {
  ensureUniqueSlug,
  isValidHttpUrl,
  normalizeAlign,
  parseJsonArray,
  sanitizeText,
  validatePublishStatus,
} from '../../lib/validation.js';

export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;

  const { results } = await env.DB.prepare(
    `SELECT * FROM projects ORDER BY display_order ASC, id ASC`
  ).all();

  const projects = (results || []).map((p) => ({
    ...p,
    features: parseJsonArray(p.features_json, []),
    is_featured: Boolean(p.is_featured),
    thumbnail_url: p.thumbnail_media_id ? `/api/media/${p.thumbnail_media_id}` : null,
  }));

  return json({ ok: true, projects }, 200, { 'Cache-Control': 'no-store' });
}

export async function onRequestPost({ request, env }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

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

  const slug = await ensureUniqueSlug(env.DB, 'projects', d.slug ? String(d.slug) : title);
  const publishStatus = validatePublishStatus(d.publish_status, 'draft');
  const features = Array.isArray(d.features)
    ? d.features.map((f) => sanitizeText(f, 200)).filter(Boolean)
    : [];

  const result = await env.DB.prepare(
    `INSERT INTO projects (
      slug, title, category, short_summary, short_summary_align, overview, overview_align,
      problem_statement, problem_statement_align, proposed_solution, proposed_solution_align,
      dataset, features_json, github_url, live_demo_url,
      demo_video_url, hackathon_name, collaboration_note, sample_prediction,
      project_status, thumbnail_media_id, publish_status, is_featured, display_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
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
      Number.isFinite(Number(d.display_order)) ? Number(d.display_order) : 0
    )
    .run();

  const projectId = result.meta.last_row_id;

  // Insert child technologies, metrics, screenshots if provided
  const batch = [];
  if (Array.isArray(d.technologies)) {
    d.technologies.forEach((tech, idx) => {
      const name = sanitizeText(tech, 80);
      if (name) {
        batch.push(
          env.DB.prepare(
            'INSERT INTO project_technologies (project_id, technology_name, display_order) VALUES (?, ?, ?)'
          ).bind(projectId, name, idx + 1)
        );
      }
    });
  }
  if (Array.isArray(d.metrics)) {
    d.metrics.forEach((m, idx) => {
      const label = sanitizeText(m?.metric_label, 120);
      const value = sanitizeText(m?.metric_value, 120);
      if (label && value) {
        batch.push(
          env.DB.prepare(
            'INSERT INTO project_metrics (project_id, metric_label, metric_value, metric_note, display_order) VALUES (?, ?, ?, ?, ?)'
          ).bind(projectId, label, value, sanitizeText(m?.metric_note, 200), idx + 1)
        );
      }
    });
  }
  if (Array.isArray(d.screenshot_media_ids)) {
    d.screenshot_media_ids.forEach((mid, idx) => {
      const mediaId = Number(mid);
      if (Number.isInteger(mediaId) && mediaId > 0) {
        batch.push(
          env.DB.prepare(
            'INSERT INTO project_media (project_id, media_id, caption, display_order) VALUES (?, ?, ?, ?)'
          ).bind(projectId, mediaId, '', idx + 1)
        );
      }
    });
  }
  if (batch.length > 0) {
    await env.DB.batch(batch);
  }

  await logAudit(env.DB, {
    userId: auth.session.user_id,
    action: 'create_project',
    entityType: 'projects',
    entityId: projectId,
    details: { title, slug, publishStatus },
    ipAddress: getClientIp(request),
  });

  await bumpContentVersion(env.DB);
  return json({ ok: true, id: projectId, slug, publish_status: publishStatus }, 201, {
    'Cache-Control': 'no-store',
  });
}
