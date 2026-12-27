import { json, errorJson } from '../../lib/http.js';
import {
  getPublicJourney,
  getPublicProfile,
  getPublicResume,
  getPublicSocialLinks,
  getSiteSettings,
} from '../../lib/content.js';

export async function onRequestGet({ env }) {
  try {
    const [profile, socialLinks, settings, resume, journey] = await Promise.all([
      getPublicProfile(env.DB),
      getPublicSocialLinks(env.DB),
      getSiteSettings(env.DB),
      getPublicResume(env.DB),
      getPublicJourney(env.DB),
    ]);

    return json(
      {
        ok: true,
        version: settings?.content_version || '1',
        profile,
        socialLinks,
        settings,
        resume,
        primaryDegree: journey?.education?.[0]?.degree || '',
      },
      200,
      { 'Cache-Control': 'no-cache, must-revalidate' }
    );
  } catch {
    return errorJson('Failed to load portfolio data.', 500, 'INTERNAL_ERROR');
  }
}
