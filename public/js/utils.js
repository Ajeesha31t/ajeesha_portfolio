export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeHref(url) {
  if (!url) return '#';
  const trimmed = String(url).trim();
  if (trimmed.startsWith('/')) return trimmed.startsWith('//') ? '#' : trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:') {
      return parsed.href;
    }
  } catch {
    return '#';
  }
  return '#';
}

export async function apiGet(path) {
  const res = await fetch(path, {
    headers: { Accept: 'application/json' },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data?.error?.code || 'REQUEST_FAILED';
    throw err;
  }
  return data;
}

export async function apiPost(path, payload) {
  const res = await fetch(path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data?.error?.code || 'REQUEST_FAILED';
    throw err;
  }
  return data;
}

export function renderDisplayName(fullName) {
  return escapeHtml(fullName || 'Ajeesha A');
}

const VALID_ALIGNS = new Set(['left', 'center', 'right', 'justify']);

export function alignClass(align) {
  const clean = typeof align === 'string' ? align.trim().toLowerCase() : '';
  return `text-align-${VALID_ALIGNS.has(clean) ? clean : 'left'}`;
}

export function renderBrandLogoHtml(settings, fallbackName = 'Ajeesha A', variant = 'footer') {
  const logoUrl = settings?.logo_url ? safeHref(settings.logo_url) : '';
  if (!logoUrl) return '';
  const w = Math.min(240, Math.max(16, Number(settings.logo_width || 40)));
  const h = Math.min(160, Math.max(16, Number(settings.logo_height || 40)));
  const maintain = settings.logo_maintain_aspect !== 'false';
  const alt = escapeHtml(settings.logo_alt_text || `${fallbackName} logo`);
  const style = maintain
    ? `width:${w}px;height:auto;max-height:${h}px;`
    : `width:${w}px;height:${h}px;`;
  return `<img src="${escapeHtml(logoUrl)}" alt="${alt}" class="site-brand-logo site-brand-logo--${escapeHtml(variant)}" style="${style}" />`;
}
