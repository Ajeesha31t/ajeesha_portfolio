import { errorJson, buildSecurityHeaders } from '../../lib/http.js';

export async function onRequestGet({ request, env }) {
  try {
    const setting = await env.DB.prepare(
      "SELECT value FROM site_settings WHERE key = 'show_resume_public' LIMIT 1"
    ).first();

    if (!setting || setting.value !== 'true') {
      return errorJson('No public resume is currently available.', 404, 'RESUME_NOT_PUBLIC');
    }

    const row = await env.DB.prepare(
      `SELECT r.id, r.title, r.version_label, r.media_id,
              m.filename, m.mime_type, m.is_private, m.data_base64, m.blob_url
       FROM resume r
       INNER JOIN media m ON m.id = r.media_id
       WHERE r.is_public = 1 AND m.is_private = 0
       ORDER BY r.id DESC
       LIMIT 1`
    ).first();

    if (!row || (!row.data_base64 && !row.blob_url) || row.mime_type !== 'application/pdf') {
      return errorJson('Published resume file not found.', 404, 'RESUME_NOT_FOUND');
    }

    let bytes = null;
    if (row.blob_url && env.MEDIA_STORE) {
      bytes = await env.MEDIA_STORE.get(row.blob_url);
    } else if (row.blob_url && row.blob_url.startsWith('https://')) {
      const blobRes = await fetch(row.blob_url);
      if (!blobRes.ok) return errorJson('Published resume file not found.', 404, 'RESUME_NOT_FOUND');
      bytes = new Uint8Array(await blobRes.arrayBuffer());
    } else {
      const binaryStr = atob(row.data_base64);
      bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
      }
    }

    const url = new URL(request.url);
    const isInline = url.searchParams.get('inline') === '1';
    const safeDownloadName = 'Ajeesha_A_Resume.pdf';
    const disposition = isInline
      ? `inline; filename="${safeDownloadName}"`
      : `attachment; filename="${safeDownloadName}"`;

    return new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': disposition,
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'CDN-Cache-Control': 'no-store',
        'Vercel-CDN-Cache-Control': 'no-store',
        ...buildSecurityHeaders(false),
      },
    });
  } catch {
    return errorJson('Failed to retrieve published resume.', 500, 'INTERNAL_ERROR');
  }
}
