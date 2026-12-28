import { parseJsonArray } from './validation.js';

export async function getPublicProfile(db) {
  const row = await db.prepare('SELECT * FROM profile WHERE id = 1 LIMIT 1').first();
  if (!row) return null;
  return {
    full_name: row.full_name,
    professional_title: row.professional_title,
    homepage_title: row.homepage_title,
    tagline: row.tagline,
    location: row.location,
    availability: row.availability,
    bio_intro: row.bio_intro,
    bio_intro_align: row.bio_intro_align || 'left',
    career_objective: row.career_objective,
    career_objective_align: row.career_objective_align || 'left',
    tagline_align: row.tagline_align || 'left',
    core_strengths: parseJsonArray(row.core_strengths_json, []),
    languages: parseJsonArray(row.languages_json, []),
    email: row.email,
    phone: row.show_phone ? row.phone : '',
    show_phone: Boolean(row.show_phone),
    portrait_url: row.portrait_media_id
      ? `/api/media/${row.portrait_media_id}`
      : '/assets/images/ajeesha-portrait.webp',
    updated_at: row.updated_at,
  };
}

export async function getPublicSocialLinks(db) {
  const { results } = await db
    .prepare(
      `SELECT id, platform, label, url, icon_name, display_order
       FROM social_links
       WHERE is_public = 1
       ORDER BY display_order ASC, id ASC`
    )
    .all();
  return results || [];
}

export async function getPublicProjects(db, { featuredOnly = false, limit = 50, offset = 0 } = {}) {
  const whereClause = featuredOnly
    ? "WHERE p.publish_status = 'published' AND p.is_featured = 1"
    : "WHERE p.publish_status = 'published'";

  const { results } = await db
    .prepare(
      `SELECT p.id, p.slug, p.title, p.category, p.short_summary, p.short_summary_align, p.project_status,
              p.thumbnail_media_id, p.is_featured, p.display_order, p.created_at, p.updated_at
       FROM projects p
       ${whereClause}
       ORDER BY p.display_order ASC, p.id ASC
       LIMIT ? OFFSET ?`
    )
    .bind(limit, offset)
    .all();

  const rows = results || [];
  if (rows.length === 0) return [];

  const { results: techRows } = await db
    .prepare('SELECT project_id, technology_name FROM project_technologies ORDER BY display_order ASC, id ASC')
    .all();
  const techMap = new Map();
  for (const t of techRows || []) {
    if (!techMap.has(t.project_id)) techMap.set(t.project_id, []);
    techMap.get(t.project_id).push(t.technology_name);
  }

  return rows.map((p) => ({
    ...p,
    technologies: techMap.get(p.id) || [],
    thumbnail_url: p.thumbnail_media_id ? `/api/media/${p.thumbnail_media_id}` : null,
  }));
}

export async function getProjectBySlug(db, slug, { includeUnpublished = false } = {}) {
  const where = includeUnpublished
    ? 'WHERE slug = ?'
    : "WHERE slug = ? AND publish_status = 'published'";

  const project = await db.prepare(`SELECT * FROM projects ${where} LIMIT 1`).bind(slug).first();
  if (!project) return null;

  const [techRes, metricsRes, mediaRes] = await Promise.all([
    db
      .prepare('SELECT id, technology_name, display_order FROM project_technologies WHERE project_id = ? ORDER BY display_order ASC, id ASC')
      .bind(project.id)
      .all(),
    db
      .prepare('SELECT id, metric_label, metric_value, metric_note, display_order FROM project_metrics WHERE project_id = ? ORDER BY display_order ASC, id ASC')
      .bind(project.id)
      .all(),
    db
      .prepare(
        `SELECT pm.id, pm.media_id, pm.caption, pm.alt_text AS pm_alt, pm.is_cover,
                pm.display_order, m.alt_text AS m_alt, m.mime_type, m.is_private
         FROM project_media pm
         INNER JOIN media m ON m.id = pm.media_id
         WHERE pm.project_id = ? AND (m.is_private = 0 OR ? = 1)
         ORDER BY pm.display_order ASC, pm.id ASC`
      )
      .bind(project.id, includeUnpublished ? 1 : 0)
      .all(),
  ]);

  return {
    id: project.id,
    slug: project.slug,
    title: project.title,
    category: project.category,
    short_summary: project.short_summary,
    short_summary_align: project.short_summary_align || 'left',
    overview: project.overview,
    overview_align: project.overview_align || 'left',
    problem_statement: project.problem_statement,
    problem_statement_align: project.problem_statement_align || 'left',
    proposed_solution: project.proposed_solution,
    proposed_solution_align: project.proposed_solution_align || 'left',
    dataset: project.dataset,
    features: parseJsonArray(project.features_json, []),
    github_url: project.github_url,
    live_demo_url: project.live_demo_url,
    demo_video_url: project.demo_video_url,
    hackathon_name: project.hackathon_name,
    collaboration_note: project.collaboration_note,
    sample_prediction: project.sample_prediction,
    project_status: project.project_status,
    publish_status: project.publish_status,
    is_featured: Boolean(project.is_featured),
    thumbnail_media_id: project.thumbnail_media_id,
    thumbnail_url: project.thumbnail_media_id ? `/api/media/${project.thumbnail_media_id}` : null,
    technologies: (techRes.results || []).map((t) => t.technology_name),
    metrics: metricsRes.results || [],
    screenshots: (mediaRes.results || []).map((m) => ({
      id: m.id,
      media_id: m.media_id,
      url: `/api/media/${m.media_id}`,
      caption: m.caption,
      is_cover: Boolean(m.is_cover),
      alt_text: m.pm_alt || m.m_alt || project.title,
    })),
    created_at: project.created_at,
    updated_at: project.updated_at,
  };
}

export async function getPublicSkills(db) {
  const [catRes, skillRes] = await Promise.all([
    db
      .prepare(
        `SELECT id, name, slug, description, display_order
         FROM skill_categories
         WHERE publish_status = 'published'
         ORDER BY display_order ASC, id ASC`
      )
      .all(),
    db
      .prepare(
        `SELECT id, category_id, name, description, display_order
         FROM skills
         WHERE publish_status = 'published'
         ORDER BY display_order ASC, id ASC`
      )
      .all(),
  ]);

  const byCategory = new Map();
  for (const skill of skillRes.results || []) {
    if (!byCategory.has(skill.category_id)) byCategory.set(skill.category_id, []);
    byCategory.get(skill.category_id).push(skill);
  }

  return (catRes.results || []).map((cat) => ({
    ...cat,
    skills: byCategory.get(cat.id) || [],
  }));
}

export async function getPublicJourney(db) {
  const [eduRes, expRes] = await Promise.all([
    db
      .prepare(
        `SELECT id, degree, institution, location, period, status_label, cgpa, percentage,
                graduation_date, logo_media_id, certificate_media_id, description, description_align, display_order
         FROM education
         WHERE publish_status = 'published'
         ORDER BY display_order ASC, id ASC`
      )
      .all(),
    db
      .prepare(
        `SELECT id, role_title, organization, mode, period, start_date, end_date,
                status_label, responsibilities_json, description_align, display_order
         FROM experience
         WHERE publish_status = 'published'
         ORDER BY display_order ASC, id ASC`
      )
      .all(),
  ]);

  return {
    education: (eduRes.results || []).map((e) => ({
      ...e,
      logo_url: e.logo_media_id ? `/api/media/${e.logo_media_id}` : null,
      certificate_url: e.certificate_media_id ? `/api/media/${e.certificate_media_id}` : null,
    })),
    experience: (expRes.results || []).map((ex) => ({
      ...ex,
      responsibilities: parseJsonArray(ex.responsibilities_json, []),
    })),
  };
}

export async function getPublicResearch(db) {
  const { results } = await db
    .prepare(
      `SELECT id, slug, title, category, summary, summary_align, methodology, dataset, status_label,
              publication_venue, publication_url, is_published_paper, display_order, updated_at
       FROM research
       WHERE publish_status = 'published'
       ORDER BY display_order ASC, id ASC`
    )
    .all();
  return results || [];
}

export async function getPublicCertificationsAndAchievements(db) {
  const [certRes, achRes] = await Promise.all([
    db
      .prepare(
        `SELECT id, title, issuer, issue_date, credential_id, credential_url,
                certificate_media_id, status_label, description_align, display_order
         FROM certifications
         WHERE publish_status = 'published'
         ORDER BY display_order ASC, id ASC`
      )
      .all(),
    db
      .prepare(
        `SELECT id, title, category, organizer, event_date, description, description_align, url, display_order
         FROM achievements
         WHERE publish_status = 'published'
         ORDER BY display_order ASC, id ASC`
      )
      .all(),
  ]);

  return {
    certifications: (certRes.results || []).map((c) => ({
      ...c,
      certificate_url: c.certificate_media_id ? `/api/media/${c.certificate_media_id}` : null,
    })),
    achievements: achRes.results || [],
  };
}

export async function getPublicResume(db) {
  const setting = await db
    .prepare("SELECT value FROM site_settings WHERE key = 'show_resume_public' LIMIT 1")
    .first();
  if (!setting || setting.value !== 'true') return null;

  const row = await db
    .prepare(
      `SELECT r.id, r.title, r.media_id, r.version_label, r.uploaded_at, m.is_private, m.mime_type
       FROM resume r
       INNER JOIN media m ON m.id = r.media_id
       WHERE r.is_public = 1 AND m.is_private = 0 AND m.mime_type = 'application/pdf'
       ORDER BY r.id DESC
       LIMIT 1`
    )
    .first();

  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    version_label: row.version_label,
    download_url: '/api/public/resume',
    inline_url: '/api/public/resume?inline=1',
    uploaded_at: row.uploaded_at,
  };
}

export async function getSiteSettings(db) {
  const { results } = await db.prepare('SELECT key, value FROM site_settings').all();
  const out = {};
  for (const row of results || []) {
    out[row.key] = row.value;
  }
  const logoId = Number(out.logo_media_id || 0);
  const favId = Number(out.favicon_media_id || 0);
  out.logo_url = Number.isInteger(logoId) && logoId > 0 ? `/api/media/${logoId}` : '';
  out.favicon_url = Number.isInteger(favId) && favId > 0 ? `/api/media/${favId}` : '';
  return out;
}
