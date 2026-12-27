import { json, errorJson } from '../../lib/http.js';
import { getPublicProjects } from '../../lib/content.js';

export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const featured = url.searchParams.get('featured') === '1';
    const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit') || 24)));
    const offset = Math.max(0, Number(url.searchParams.get('offset') || 0));

    const projects = await getPublicProjects(env.DB, {
      featuredOnly: featured,
      limit,
      offset,
    });

    return json(
      { ok: true, projects, pagination: { limit, offset, count: projects.length } },
      200,
      { 'Cache-Control': 'no-cache, must-revalidate' }
    );
  } catch {
    return errorJson('Failed to load projects.', 500, 'INTERNAL_ERROR');
  }
}
