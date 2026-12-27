import { buildSecurityHeaders } from './lib/http.js';
import { escapeHtml } from './lib/validation.js';
import { getProjectBySlug, getPublicProfile } from './lib/content.js';

const STATIC_EXT_RE = /\.(css|js|mjs|png|jpg|jpeg|webp|svg|ico|woff2?|json|xml|txt|map)$/i;

const ROUTE_META = {
  '/': {
    title: 'Ajeesha A. — AI & Data Science Portfolio',
    description: 'Turning data into intelligence. Portfolio of Ajeesha A., M.Sc. Artificial Intelligence student specializing in Machine Learning, Data Science, and AI Data Quality.',
  },
  '/about': {
    title: 'About — Ajeesha A.',
    description: 'Postgraduate Artificial Intelligence student with practical experience in AI data annotation, prompt evaluation, data quality checks, and Python-based machine learning.',
  },
  '/projects': {
    title: 'Projects — Ajeesha A.',
    description: 'Selected AI, Machine Learning, Climate Data Science, and Hackathon projects by Ajeesha A.',
  },
  '/skills': {
    title: 'Technical Skills — Ajeesha A.',
    description: 'AI & Machine Learning, AI Data & Quality, Programming & Data Science, Frameworks, Web, and Developer Tools.',
  },
  '/journey': {
    title: 'Education & Experience — Ajeesha A.',
    description: 'Academic background and professional experience of Ajeesha A. across AI data annotation, R&D, and machine learning.',
  },
  '/research': {
    title: 'Research — Ajeesha A.',
    description: 'Ongoing academic research in climate-driven atmospheric pollution connectivity and machine learning clustering.',
  },
  '/certifications': {
    title: 'Certifications & Achievements — Ajeesha A.',
    description: 'Verified certifications, workshops, hackathons, and academic achievements of Ajeesha A.',
  },
  '/contact': {
    title: 'Contact — Ajeesha A.',
    description: 'Connect with Ajeesha A. for AI/ML, Data Science, and Data Analytics internship opportunities.',
  },
  '/privacy': {
    title: 'Privacy Policy — Ajeesha A.',
    description: 'Privacy and data handling policy for Ajeesha A.’s portfolio website.',
  },
};

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  const path = url.pathname;

  // Let API routes and static assets pass through directly
  if (path.startsWith('/api/') || path === '/robots.txt' || path === '/sitemap.xml' || STATIC_EXT_RE.test(path)) {
    return next();
  }

  // Admin routes serve /admin/ (public/admin/index.html) with noindex
  const isAdminRoute = path === '/admin' || path.startsWith('/admin/');
  const assetPath = isAdminRoute ? '/admin/' : '/';

  const assetUrl = new URL(assetPath, url.origin);
  const assetResponse = await env.ASSETS.fetch(assetUrl);
  if (!assetResponse.ok) {
    return next();
  }

  let html = await assetResponse.text();
  let status = 200;
  let title = 'Ajeesha A. — AI & Data Science Portfolio';
  let description = ROUTE_META['/'].description;
  let robots = isAdminRoute ? 'noindex, nofollow' : 'index, follow';
  const canonical = `${url.origin}${path === '/' ? '' : path}`;
  let structuredData = null;

  if (!isAdminRoute) {
    if (ROUTE_META[path]) {
      title = ROUTE_META[path].title;
      description = ROUTE_META[path].description;
      if (path === '/' && env.DB) {
        try {
          const profile = await getPublicProfile(env.DB);
          if (profile) {
            structuredData = {
              '@context': 'https://schema.org',
              '@type': 'Person',
              name: profile.full_name,
              jobTitle: profile.professional_title,
              url: url.origin,
              sameAs: [
                'https://github.com/Ajeesha31t',
                'https://www.linkedin.com/in/ajeesha31t/',
              ],
            };
          }
        } catch {
          // ignore DB error in meta injection
        }
      }
    } else if (path.startsWith('/projects/') && path.length > '/projects/'.length) {
      const slug = path.slice('/projects/'.length).replace(/\/+$/, '');
      const isPreview = url.searchParams.get('preview') === '1';
      if (env.DB) {
        try {
          const project = await getProjectBySlug(env.DB, slug, { includeUnpublished: isPreview });
          if (project) {
            title = `${project.title} — Ajeesha A.`;
            description = project.short_summary || project.overview?.slice(0, 160) || description;
            structuredData = {
              '@context': 'https://schema.org',
              '@type': 'CreativeWork',
              name: project.title,
              description,
              author: { '@type': 'Person', name: 'Ajeesha A.' },
              url: canonical,
            };
          } else {
            status = 404;
            title = 'Project Not Found — Ajeesha A.';
            robots = 'noindex, nofollow';
          }
        } catch {
          // fallback to client
        }
      }
    } else {
      status = 404;
      title = 'Page Not Found — Ajeesha A.';
      description = 'The requested page could not be found.';
      robots = 'noindex, nofollow';
    }
  } else {
    title = 'Admin Dashboard — Ajeesha A. Portfolio';
    description = 'Private portfolio administration console.';
  }

  const metaTags = [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}" />`,
    `<meta name="robots" content="${escapeHtml(robots)}" />`,
    `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonical)}" />`,
    `<meta name="twitter:card" content="summary" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
    structuredData
      ? `<script type="application/ld+json">${JSON.stringify(structuredData)}</script>`
      : '',
  ]
    .filter(Boolean)
    .join('\n  ');

  html = html.replace('<!--SEO_META-->', metaTags);

  return new Response(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': isAdminRoute ? 'no-store' : 'public, max-age=0, must-revalidate',
      ...buildSecurityHeaders(true),
    },
  });
}
