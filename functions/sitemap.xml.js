import { escapeHtml } from './lib/validation.js';

export async function onRequestGet({ request, env }) {
  const origin = new URL(request.url).origin;
  const staticRoutes = [
    '/',
    '/about',
    '/projects',
    '/skills',
    '/journey',
    '/research',
    '/certifications',
    '/contact',
    '/privacy',
  ];

  let projectRows = [];
  try {
    const res = await env.DB.prepare(
      "SELECT slug, updated_at FROM projects WHERE publish_status = 'published' ORDER BY display_order ASC, id ASC"
    ).all();
    projectRows = res.results || [];
  } catch {
    projectRows = [];
  }

  const urls = staticRoutes.map(
    (path) => `  <url>
    <loc>${escapeHtml(origin + path)}</loc>
    <changefreq>weekly</changefreq>
    <priority>${path === '/' ? '1.0' : '0.8'}</priority>
  </url>`
  );

  for (const proj of projectRows) {
    const lastmod = proj.updated_at ? String(proj.updated_at).slice(0, 10) : '';
    urls.push(`  <url>
    <loc>${escapeHtml(`${origin}/projects/${proj.slug}`)}</loc>${lastmod ? `\n    <lastmod>${escapeHtml(lastmod)}</lastmod>` : ''}
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>`);
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>`;

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
}
