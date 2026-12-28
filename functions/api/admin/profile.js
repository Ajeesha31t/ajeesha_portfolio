import { errorJson, json, readJsonBody } from '../../lib/http.js';
import { bumpContentVersion, getClientIp, logAudit, requireAdmin } from '../../lib/auth.js';
import { isValidEmail, normalizeAlign, parseJsonArray, sanitizeText } from '../../lib/validation.js';

export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;

  const row = await env.DB.prepare('SELECT * FROM profile WHERE id = 1 LIMIT 1').first();
  if (!row) return errorJson('Profile not found.', 404, 'NOT_FOUND');

  return json(
    {
      ok: true,
      profile: {
        ...row,
        core_strengths: parseJsonArray(row.core_strengths_json, []),
        languages: parseJsonArray(row.languages_json, []),
        show_phone: Boolean(row.show_phone),
      },
    },
    200,
    { 'Cache-Control': 'no-store' }
  );
}

export async function onRequestPut({ request, env }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.error, 400, 'INVALID_BODY');

  const d = body.data;
  const fullName = sanitizeText(d.full_name, 120);
  const professionalTitle = sanitizeText(d.professional_title, 200);
  const homepageTitle = sanitizeText(d.homepage_title, 120);
  const tagline = sanitizeText(d.tagline, 240);
  const location = sanitizeText(d.location, 120);
  const availability = sanitizeText(d.availability, 300);
  const bioIntro = sanitizeText(d.bio_intro, 5000);
  const careerObjective = sanitizeText(d.career_objective, 2000);
  const email = sanitizeText(d.email, 254);
  const phone = sanitizeText(d.phone, 40);
  const showPhone = d.show_phone ? 1 : 0;
  const portraitMediaId = d.portrait_media_id ? Number(d.portrait_media_id) : null;
  const bioIntroAlign = normalizeAlign(d.bio_intro_align);
  const careerObjectiveAlign = normalizeAlign(d.career_objective_align);
  const taglineAlign = normalizeAlign(d.tagline_align);

  if (!fullName || !homepageTitle || !tagline) {
    return errorJson('Full name, homepage title, and tagline are required.', 400, 'VALIDATION_ERROR');
  }
  if (!isValidEmail(email)) {
    return errorJson('A valid email address is required.', 400, 'VALIDATION_ERROR');
  }

  const strengths = Array.isArray(d.core_strengths)
    ? d.core_strengths.map((s) => sanitizeText(s, 80)).filter(Boolean)
    : [];
  const languages = Array.isArray(d.languages)
    ? d.languages.map((s) => sanitizeText(s, 60)).filter(Boolean)
    : [];

  await env.DB.prepare(
    `UPDATE profile SET
      full_name = ?, professional_title = ?, homepage_title = ?, tagline = ?,
      location = ?, availability = ?, bio_intro = ?, career_objective = ?,
      bio_intro_align = ?, career_objective_align = ?, tagline_align = ?,
      core_strengths_json = ?, languages_json = ?, email = ?, phone = ?,
      show_phone = ?, portrait_media_id = ?, updated_at = datetime('now')
     WHERE id = 1`
  )
    .bind(
      fullName,
      professionalTitle,
      homepageTitle,
      tagline,
      location,
      availability,
      bioIntro,
      careerObjective,
      bioIntroAlign,
      careerObjectiveAlign,
      taglineAlign,
      JSON.stringify(strengths),
      JSON.stringify(languages),
      email,
      phone,
      showPhone,
      portraitMediaId
    )
    .run();

  await logAudit(env.DB, {
    userId: auth.session.user_id,
    action: 'update_profile',
    entityType: 'profile',
    entityId: 1,
    ipAddress: getClientIp(request),
  });

  await bumpContentVersion(env.DB);
  return json({ ok: true, message: 'Profile updated successfully.' }, 200, {
    'Cache-Control': 'no-store',
  });
}
