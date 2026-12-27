import { json, errorJson } from '../../lib/http.js';
import { getPublicResearch } from '../../lib/content.js';

export async function onRequestGet({ env }) {
  try {
    const research = await getPublicResearch(env.DB);
    return json({ ok: true, research }, 200, {
      'Cache-Control': 'no-cache, must-revalidate',
    });
  } catch {
    return errorJson('Failed to load research.', 500, 'INTERNAL_ERROR');
  }
}
