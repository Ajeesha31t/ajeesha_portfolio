import { errorJson, buildSecurityHeaders } from '../../lib/http.js';
import { getSession } from '../../lib/auth.js';

export async function onRequestGet({ request, env, params }) {
  try {
    const id = Number(params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return errorJson('Invalid media ID.', 400, 'BAD_REQUEST');
    }

    const row = await env.DB.prepare(
      'SELECT id, filename, original_name, mime_type, is_private, data_base64, blob_url, storage_provider FROM media WHERE id = ? LIMIT 1'
    )
      .bind(id)
      .first();

    if (!row) {
      return errorJson('Media not found.', 404, 'NOT_FOUND');
    }

    if (row.is_private) {
      const session = await getSession(request, env);
      if (!session) {
        return errorJson('Authentication required to access private media.', 401, 'UNAUTHORIZED');
      }
    }

    let bytes = null;
    if (row.blob_url && env.MEDIA_STORE) {
      bytes = await env.MEDIA_STORE.get(row.blob_url);
    } else if (row.blob_url && row.blob_url.startsWith('https://')) {
      const blobRes = await fetch(row.blob_url);
      if (!blobRes.ok) return errorJson('Media blob not found.', 404, 'NOT_FOUND');
      bytes = new Uint8Array(await blobRes.arrayBuffer());
    } else {
      const binaryStr = atob(row.data_base64);
      bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
      }
    }

    const url = new URL(request.url);
    const download = url.searchParams.get('download') === '1';
    const disposition = download
      ? `attachment; filename="${row.filename}"`
      : `inline; filename="${row.filename}"`;

    const isSensitive = Boolean(row.is_private || row.mime_type === 'application/pdf');
    const cacheControl = isSensitive ? 'no-store, no-cache, must-revalidate' : 'no-cache, must-revalidate';

    return new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': row.mime_type,
        'Content-Disposition': disposition,
        'Cache-Control': cacheControl,
        ...(isSensitive ? { 'CDN-Cache-Control': 'no-store', 'Vercel-CDN-Cache-Control': 'no-store' } : {}),
        ...buildSecurityHeaders(false),
      },
    });
  } catch {
    return errorJson('Failed to retrieve media.', 500, 'INTERNAL_ERROR');
  }
}
