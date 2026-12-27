import { json, errorJson } from '../../../lib/http.js';
import { getProjectBySlug } from '../../../lib/content.js';
import { getSession } from '../../../lib/auth.js';

export async function onRequestGet({ request, env, params }) {
  try {
    const slug = String(params.slug || '').trim();
    if (!slug) return errorJson('Project slug is required.', 400, 'BAD_REQUEST');

    const url = new URL(request.url);
    const previewRequested = url.searchParams.get('preview') === '1';
    let includeUnpublished = false;

    if (previewRequested) {
      const session = await getSession(request, env);
      if (!session) {
        return errorJson('Authentication required to preview unpublished projects.', 401, 'UNAUTHORIZED');
      }
      includeUnpublished = true;
    }

    const project = await getProjectBySlug(env.DB, slug, { includeUnpublished });
    if (!project) {
      return errorJson('Project not found.', 404, 'NOT_FOUND');
    }

    return json({ ok: true, project }, 200, {
      'Cache-Control': includeUnpublished
        ? 'no-store'
        : 'no-cache, must-revalidate',
    });
  } catch {
    return errorJson('Failed to load project details.', 500, 'INTERNAL_ERROR');
  }
}
