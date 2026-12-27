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
  const clean = escapeHtml(fullName || 'Ajeesha A');
  return `${clean}<span class="accent-dot">.</span>`;
}
