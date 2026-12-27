import { json, errorJson } from '../../lib/http.js';
import { getPublicCertificationsAndAchievements } from '../../lib/content.js';

export async function onRequestGet({ env }) {
  try {
    const data = await getPublicCertificationsAndAchievements(env.DB);
    return json({ ok: true, ...data }, 200, {
      'Cache-Control': 'no-cache, must-revalidate',
    });
  } catch {
    return errorJson('Failed to load certifications and achievements.', 500, 'INTERNAL_ERROR');
  }
}
