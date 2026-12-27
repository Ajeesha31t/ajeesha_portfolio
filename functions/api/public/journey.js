import { json, errorJson } from '../../lib/http.js';
import { getPublicJourney } from '../../lib/content.js';

export async function onRequestGet({ env }) {
  try {
    const journey = await getPublicJourney(env.DB);
    return json({ ok: true, ...journey }, 200, {
      'Cache-Control': 'no-cache, must-revalidate',
    });
  } catch {
    return errorJson('Failed to load education and experience.', 500, 'INTERNAL_ERROR');
  }
}
