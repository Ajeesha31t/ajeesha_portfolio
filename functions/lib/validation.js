export const MAX_MEDIA_BYTES = 750 * 1024; // 750 KB to stay safely under D1 1 MB row limit

export const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

export const ALLOWED_PUBLISH_STATUSES = new Set(['draft', 'published', 'archived']);
export const ALLOWED_ALIGNMENTS = new Set(['left', 'center', 'right', 'justify']);

export function normalizeAlign(value, fallback = 'left') {
  const clean = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return ALLOWED_ALIGNMENTS.has(clean) ? clean : fallback;
}
export const ALLOWED_MESSAGE_STATUSES = new Set(['unread', 'read', 'archived']);
export const ALLOWED_ACHIEVEMENT_CATEGORIES = new Set([
  'hackathon',
  'workshop',
  'award',
  'achievement',
]);

export function sanitizeText(value, maxLength = 5000) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\0/g, '').trim().slice(0, maxLength);
}

export function isValidEmail(email) {
  if (typeof email !== 'string') return false;
  const trimmed = email.trim();
  if (trimmed.length < 5 || trimmed.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function isValidHttpUrl(value) {
  if (!value) return true; // optional URLs may be empty
  if (typeof value !== 'string') return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isValidHref(value) {
  if (!value) return true;
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'http:' ||
      parsed.protocol === 'https:' ||
      parsed.protocol === 'mailto:'
    );
  } catch {
    return false;
  }
}

export function slugify(text) {
  const base = String(text || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return base || 'item';
}

export async function ensureUniqueSlug(db, table, rawTitleOrSlug, excludeId = null) {
  const allowedTables = new Set(['projects', 'skill_categories', 'research']);
  if (!allowedTables.has(table)) {
    throw new Error('Unsupported table for slug generation');
  }
  const base = slugify(rawTitleOrSlug);
  let candidate = base;
  let counter = 2;

  while (true) {
    const stmt = excludeId
      ? db.prepare(`SELECT id FROM ${table} WHERE slug = ? AND id != ? LIMIT 1`).bind(candidate, excludeId)
      : db.prepare(`SELECT id FROM ${table} WHERE slug = ? LIMIT 1`).bind(candidate);
    const existing = await stmt.first();
    if (!existing) return candidate;
    candidate = `${base}-${counter}`;
    counter += 1;
  }
}

export function validatePublishStatus(status, fallback = 'draft') {
  if (typeof status === 'string' && ALLOWED_PUBLISH_STATUSES.has(status)) {
    return status;
  }
  return fallback;
}

export function detectFileSignature(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  // PDF: %PDF-
  if (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return 'application/pdf';
  }
  return null;
}

export function makeSafeFilename(originalName, mimeType) {
  const extMap = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'application/pdf': 'pdf',
  };
  const ext = extMap[mimeType] || 'bin';
  const base = slugify(String(originalName || 'upload').replace(/\.[^.]+$/, '')).slice(0, 48);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${base}-${Date.now()}-${rand}.${ext}`;
}

export function validateFileUpload({ originalName, mimeType, bytes }) {
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return {
      ok: false,
      status: 415,
      error: 'Unsupported file type. Allowed formats: JPEG, PNG, WebP, and PDF.',
    };
  }
  if (!(bytes instanceof Uint8Array) || bytes.length === 0) {
    return { ok: false, status: 400, error: 'Uploaded file is empty.' };
  }
  if (bytes.length > MAX_MEDIA_BYTES) {
    return {
      ok: false,
      status: 413,
      error: `File exceeds the ${Math.round(MAX_MEDIA_BYTES / 1024)} KB D1 storage limit. Please compress the file before uploading.`,
    };
  }
  const detected = detectFileSignature(bytes);
  if (!detected || detected !== mimeType) {
    return {
      ok: false,
      status: 400,
      error: 'File content signature does not match the declared MIME type.',
    };
  }
  return {
    ok: true,
    safeFilename: makeSafeFilename(originalName, mimeType),
    mimeType: detected,
    sizeBytes: bytes.length,
  };
}

export function parseJsonArray(raw, fallback = []) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
