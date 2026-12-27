import { createLibsqlD1Adapter } from './_lib/db.js';
import { createMediaStore } from './_lib/blob.js';

import * as healthHandler from '../functions/api/health.js';
import * as contactHandler from '../functions/api/contact.js';
import * as authLoginHandler from '../functions/api/auth/login.js';
import * as authLogoutHandler from '../functions/api/auth/logout.js';
import * as authMeHandler from '../functions/api/auth/me.js';
import * as authChangePwHandler from '../functions/api/auth/change-password.js';
import * as pubBootstrapHandler from '../functions/api/public/bootstrap.js';
import * as pubVersionHandler from '../functions/api/public/version.js';
import * as pubProjectsHandler from '../functions/api/public/projects.js';
import * as pubProjectSlugHandler from '../functions/api/public/projects/[slug].js';
import * as pubSkillsHandler from '../functions/api/public/skills.js';
import * as pubJourneyHandler from '../functions/api/public/journey.js';
import * as pubResearchHandler from '../functions/api/public/research.js';
import * as pubCertsHandler from '../functions/api/public/certifications.js';
import * as pubResumeHandler from '../functions/api/public/resume.js';
import * as mediaIdHandler from '../functions/api/media/[id].js';
import * as adminOverviewHandler from '../functions/api/admin/overview.js';
import * as adminProfileHandler from '../functions/api/admin/profile.js';
import * as adminProjectsHandler from '../functions/api/admin/projects.js';
import * as adminProjectIdHandler from '../functions/api/admin/projects/[id].js';
import * as adminProjectImagesHandler from '../functions/api/admin/projects/[id]/images.js';
import * as adminSkillsHandler from '../functions/api/admin/skills.js';
import * as adminEducationHandler from '../functions/api/admin/education.js';
import * as adminExperienceHandler from '../functions/api/admin/experience.js';
import * as adminResearchHandler from '../functions/api/admin/research.js';
import * as adminCertsHandler from '../functions/api/admin/certifications.js';
import * as adminAchievementsHandler from '../functions/api/admin/achievements.js';
import * as adminMediaHandler from '../functions/api/admin/media.js';
import * as adminResumeHandler from '../functions/api/admin/resume.js';
import * as adminSocialHandler from '../functions/api/admin/social-links.js';
import * as adminMessagesHandler from '../functions/api/admin/messages.js';
import * as adminSettingsHandler from '../functions/api/admin/settings.js';
import * as adminBackupHandler from '../functions/api/admin/backup.js';
import * as robotsHandler from '../functions/robots.txt.js';
import * as sitemapHandler from '../functions/sitemap.xml.js';

const STATIC_ROUTES = new Map([
  ['/api/health', healthHandler],
  ['/api/contact', contactHandler],
  ['/api/auth/login', authLoginHandler],
  ['/api/auth/logout', authLogoutHandler],
  ['/api/auth/me', authMeHandler],
  ['/api/auth/change-password', authChangePwHandler],
  ['/api/public/bootstrap', pubBootstrapHandler],
  ['/api/public/version', pubVersionHandler],
  ['/api/public/projects', pubProjectsHandler],
  ['/api/public/skills', pubSkillsHandler],
  ['/api/public/journey', pubJourneyHandler],
  ['/api/public/research', pubResearchHandler],
  ['/api/public/certifications', pubCertsHandler],
  ['/api/public/resume', pubResumeHandler],
  ['/api/admin/overview', adminOverviewHandler],
  ['/api/admin/profile', adminProfileHandler],
  ['/api/admin/projects', adminProjectsHandler],
  ['/api/admin/skills', adminSkillsHandler],
  ['/api/admin/education', adminEducationHandler],
  ['/api/admin/experience', adminExperienceHandler],
  ['/api/admin/research', adminResearchHandler],
  ['/api/admin/certifications', adminCertsHandler],
  ['/api/admin/achievements', adminAchievementsHandler],
  ['/api/admin/media', adminMediaHandler],
  ['/api/admin/resume', adminResumeHandler],
  ['/api/admin/social-links', adminSocialHandler],
  ['/api/admin/messages', adminMessagesHandler],
  ['/api/admin/settings', adminSettingsHandler],
  ['/api/admin/backup', adminBackupHandler],
  ['/robots.txt', robotsHandler],
  ['/sitemap.xml', sitemapHandler],
]);

let cachedDb = null;
let cachedDbUrl = '';

function getEnvContext(overrides = {}) {
  const merged = { ...process.env, ...overrides };
  const dbUrl = (merged.TURSO_DATABASE_URL || '').trim();
  if (!cachedDb || cachedDbUrl !== dbUrl) {
    cachedDb = createLibsqlD1Adapter({
      url: dbUrl,
      authToken: (merged.TURSO_AUTH_TOKEN || '').trim(),
    });
    cachedDbUrl = dbUrl;
  }
  const mediaStore = createMediaStore(merged);
  return {
    ...merged,
    DB: cachedDb,
    MEDIA_STORE: mediaStore,
  };
}

function resolveRoute(pathname) {
  const staticMod = STATIC_ROUTES.get(pathname);
  if (staticMod) return { mod: staticMod, params: {} };

  const slugMatch = pathname.match(/^\/api\/public\/projects\/([^/]+)$/);
  if (slugMatch) {
    return { mod: pubProjectSlugHandler, params: { slug: decodeURIComponent(slugMatch[1]) } };
  }

  const mediaMatch = pathname.match(/^\/api\/media\/([^/]+)$/);
  if (mediaMatch) {
    return { mod: mediaIdHandler, params: { id: decodeURIComponent(mediaMatch[1]) } };
  }

  const projImagesMatch = pathname.match(/^\/api\/admin\/projects\/([^/]+)\/images$/);
  if (projImagesMatch) {
    return { mod: adminProjectImagesHandler, params: { id: decodeURIComponent(projImagesMatch[1]) } };
  }

  const projIdMatch = pathname.match(/^\/api\/admin\/projects\/([^/]+)$/);
  if (projIdMatch) {
    return { mod: adminProjectIdHandler, params: { id: decodeURIComponent(projIdMatch[1]) } };
  }

  return null;
}

async function readRawBody(req) {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined;
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return chunks.length ? Buffer.concat(chunks) : undefined;
}

function getMethodExport(mod, method) {
  const m = String(method || 'GET').toUpperCase();
  if (m === 'GET' || m === 'HEAD') return mod.onRequestGet;
  if (m === 'POST') return mod.onRequestPost;
  if (m === 'PUT') return mod.onRequestPut;
  if (m === 'PATCH') return mod.onRequestPatch;
  if (m === 'DELETE') return mod.onRequestDelete;
  return null;
}

export function createVercelHandler(envOverrides = {}) {
  return async function handler(req, res) {
    try {
      const proto = req.headers['x-forwarded-proto'] || 'http';
      const host = req.headers['x-forwarded-host'] || req.headers.host || '127.0.0.1';
      const rawUrl = new URL(req.url || '/', `${proto}://${host}`);
      const rewrittenRoute = rawUrl.searchParams.get('__route');
      if (rewrittenRoute) {
        rawUrl.pathname = rewrittenRoute;
        rawUrl.searchParams.delete('__route');
      }

      const matched = resolveRoute(rawUrl.pathname);
      if (!matched) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ ok: false, error: 'API route not found.' }));
        return;
      }

      const fn = getMethodExport(matched.mod, req.method);
      if (!fn) {
        res.statusCode = 405;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ ok: false, error: 'Method not allowed.' }));
        return;
      }

      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (Array.isArray(v)) {
          for (const item of v) headers.append(k, item);
        } else if (v !== undefined) {
          headers.set(k, String(v));
        }
      }

      const body = await readRawBody(req);
      const webReq = new Request(rawUrl.toString(), {
        method: req.method,
        headers,
        body,
      });

      const env = getEnvContext(envOverrides);
      const webRes = await fn({ request: webReq, env, params: matched.params });

      res.statusCode = webRes.status;
      const setCookies = typeof webRes.headers.getSetCookie === 'function' ? webRes.headers.getSetCookie() : [];
      webRes.headers.forEach((val, key) => {
        if (key.toLowerCase() === 'set-cookie') return;
        res.setHeader(key, val);
      });
      if (setCookies.length > 0) {
        res.setHeader('Set-Cookie', setCookies);
      } else if (webRes.headers.has('set-cookie')) {
        res.setHeader('Set-Cookie', webRes.headers.get('set-cookie'));
      }

      const outBuf = Buffer.from(await webRes.arrayBuffer());
      res.end(outBuf);
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ ok: false, error: err?.message || 'Internal server error.' }));
    }
  };
}

export default createVercelHandler();
