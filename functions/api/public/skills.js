import { json, errorJson } from '../../lib/http.js';
import { getPublicSkills } from '../../lib/content.js';

export async function onRequestGet({ env }) {
  try {
    const categories = await getPublicSkills(env.DB);
    return json({ ok: true, categories }, 200, {
      'Cache-Control': 'no-cache, must-revalidate',
    });
  } catch {
    return errorJson('Failed to load skills.', 500, 'INTERNAL_ERROR');
  }
}
