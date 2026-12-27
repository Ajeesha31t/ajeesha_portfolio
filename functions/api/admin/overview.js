import { json } from '../../lib/http.js';
import { requireAdmin } from '../../lib/auth.js';

export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;

  const [
    projectsTotal,
    projectsPublished,
    skillsTotal,
    unreadMessages,
    totalMedia,
    certCount,
    recentAudit,
  ] = await Promise.all([
    env.DB.prepare('SELECT COUNT(*) AS c FROM projects').first(),
    env.DB.prepare("SELECT COUNT(*) AS c FROM projects WHERE publish_status = 'published'").first(),
    env.DB.prepare('SELECT COUNT(*) AS c FROM skills').first(),
    env.DB.prepare("SELECT COUNT(*) AS c FROM contact_messages WHERE status = 'unread'").first(),
    env.DB.prepare('SELECT COUNT(*) AS c, COALESCE(SUM(size_bytes), 0) AS bytes FROM media').first(),
    env.DB.prepare('SELECT COUNT(*) AS c FROM certifications').first(),
    env.DB.prepare(
      'SELECT id, action, entity_type, entity_id, created_at FROM audit_log ORDER BY id DESC LIMIT 10'
    ).all(),
  ]);

  return json(
    {
      ok: true,
      stats: {
        projectsTotal: projectsTotal?.c || 0,
        projectsPublished: projectsPublished?.c || 0,
        skillsTotal: skillsTotal?.c || 0,
        unreadMessages: unreadMessages?.c || 0,
        mediaCount: totalMedia?.c || 0,
        mediaBytes: totalMedia?.bytes || 0,
        certificationsTotal: certCount?.c || 0,
      },
      recentAudit: recentAudit.results || [],
    },
    200,
    { 'Cache-Control': 'no-store' }
  );
}
