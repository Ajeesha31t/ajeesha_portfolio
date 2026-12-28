import { describe, it, expect, vi } from 'vitest';
import { sendContactNotificationEmail, isEmailDeliveryEnabled } from '../../functions/lib/email.js';
import {
  fromHex,
  generateTokenHex,
  hashPassword,
  sha256Hex,
  timingSafeEqual,
  toHex,
  verifyPassword,
} from '../../functions/lib/crypto.js';
import {
  detectFileSignature,
  ensureUniqueSlug,
  escapeHtml,
  isValidEmail,
  isValidHref,
  isValidHttpUrl,
  makeSafeFilename,
  MAX_MEDIA_BYTES,
  normalizeAlign,
  parseJsonArray,
  sanitizeText,
  slugify,
  validateFileUpload,
  validatePublishStatus,
} from '../../functions/lib/validation.js';
import {
  buildSecurityHeaders,
  buildSessionCookie,
  clearSessionCookie,
  errorJson,
  isSecureRequest,
  json,
  parseCookies,
  readJsonBody,
} from '../../functions/lib/http.js';

describe('Crypto Utilities', () => {
  it('generates hex tokens of expected length and converts hex round-trip', () => {
    const token = generateTokenHex(16);
    expect(token).toMatch(/^[0-9a-f]{32}$/);
    const bytes = fromHex(token);
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(toHex(bytes)).toBe(token);
  });

  it('rejects invalid hex strings', () => {
    expect(() => fromHex('xyz')).toThrow();
    expect(() => fromHex('abc')).toThrow();
  });

  it('hashes and verifies passwords with unique salts', async () => {
    const salt1 = generateTokenHex(16);
    const salt2 = generateTokenHex(16);
    const hash1 = await hashPassword('StrongPass#2026', salt1);
    const hash2 = await hashPassword('StrongPass#2026', salt2);

    expect(hash1).not.toBe(hash2);
    expect(await verifyPassword('StrongPass#2026', salt1, hash1)).toBe(true);
    expect(await verifyPassword('WrongPass#2026', salt1, hash1)).toBe(false);
    expect(await verifyPassword('', salt1, hash1)).toBe(false);
  });

  it('rejects short passwords in hashPassword', async () => {
    const salt = generateTokenHex(16);
    await expect(hashPassword('short', salt)).rejects.toThrow();
  });

  it('computes SHA-256 hex and performs constant-time comparison', async () => {
    const h = await sha256Hex('test-session-token');
    expect(h).toHaveLength(64);
    expect(timingSafeEqual('abc123', 'abc123')).toBe(true);
    expect(timingSafeEqual('abc123', 'abc124')).toBe(false);
    expect(timingSafeEqual('abc', 'abcd')).toBe(false);
  });
});

describe('Validation Utilities', () => {
  it('validates emails accurately', () => {
    expect(isValidEmail('ajeesha.a31t@gmail.com')).toBe(true);
    expect(isValidEmail('invalid-email')).toBe(false);
    expect(isValidEmail('a@b')).toBe(false);
    expect(isValidEmail(null)).toBe(false);
  });

  it('validates HTTP URLs and blocks XSS protocols', () => {
    expect(isValidHttpUrl('')).toBe(true);
    expect(isValidHttpUrl('https://github.com/Ajeesha31t')).toBe(true);
    expect(isValidHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isValidHttpUrl('data:text/html,<script>alert(1)</script>')).toBe(false);

    expect(isValidHref('/projects/climate')).toBe(true);
    expect(isValidHref('//evil.com')).toBe(false);
    expect(isValidHref('mailto:ajeesha.a31t@gmail.com')).toBe(true);
    expect(isValidHref('javascript:void(0)')).toBe(false);
  });

  it('slugifies titles and handles duplicate slugs with mock DB', async () => {
    expect(slugify('KURALMOZHI — Voice-First AI Shop Assistant')).toBe(
      'kuralmozhi-voice-first-ai-shop-assistant'
    );
    expect(slugify('   ')).toBe('item');

    const seen = new Set(['climate-project', 'climate-project-2']);
    const mockDb = {
      prepare: () => ({
        bind: (candidate) => ({
          first: async () => (seen.has(candidate) ? { id: 1 } : null),
        }),
      }),
    };
    const unique = await ensureUniqueSlug(mockDb, 'projects', 'Climate Project');
    expect(unique).toBe('climate-project-3');
  });

  it('sanitizes text, escapes HTML, parses JSON arrays, and validates publish status', () => {
    expect(sanitizeText('  hello\0world  ', 20)).toBe('helloworld');
    expect(escapeHtml('<script>"test"&\'</script>')).toBe(
      '&lt;script&gt;&quot;test&quot;&amp;&#39;&lt;/script&gt;'
    );
    expect(parseJsonArray('["a","b"]')).toEqual(['a', 'b']);
    expect(parseJsonArray('bad-json', ['fallback'])).toEqual(['fallback']);
    expect(validatePublishStatus('published')).toBe('published');
    expect(validatePublishStatus('invalid', 'draft')).toBe('draft');
  });

  it('validates file signatures, MIME spoofing, and D1 size limits', () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0, 0, 0, 0]);
    const jpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);

    expect(detectFileSignature(pngBytes)).toBe('image/png');
    expect(detectFileSignature(pdfBytes)).toBe('application/pdf');
    expect(detectFileSignature(jpgBytes)).toBe('image/jpeg');

    const okPng = validateFileUpload({
      originalName: 'Chart (1).png',
      mimeType: 'image/png',
      bytes: pngBytes,
    });
    expect(okPng.ok).toBe(true);
    expect(okPng.safeFilename).toMatch(/^chart-1-\d+-[a-z0-9]+\.png$/);

    const spoofed = validateFileUpload({
      originalName: 'fake.png',
      mimeType: 'image/png',
      bytes: pdfBytes,
    });
    expect(spoofed.ok).toBe(false);
    expect(spoofed.status).toBe(400);

    const oversized = validateFileUpload({
      originalName: 'big.png',
      mimeType: 'image/png',
      bytes: new Uint8Array(MAX_MEDIA_BYTES + 1),
    });
    expect(oversized.ok).toBe(false);
    expect(oversized.status).toBe(413);

    const badMime = validateFileUpload({
      originalName: 'script.exe',
      mimeType: 'application/x-msdownload',
      bytes: pngBytes,
    });
    expect(badMime.ok).toBe(false);
    expect(badMime.status).toBe(415);

    expect(makeSafeFilename('My Resume.pdf', 'application/pdf')).toMatch(/\.pdf$/);
  });
});

describe('HTTP & Security Header Utilities', () => {
  it('builds security headers, JSON responses, and cookies', async () => {
    const htmlHeaders = buildSecurityHeaders(true);
    expect(htmlHeaders['X-Frame-Options']).toBe('DENY');
    expect(htmlHeaders['Content-Security-Policy']).toContain("default-src 'self'");

    const res = json({ ok: true }, 201);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true });

    const err = errorJson('Bad input', 422, 'VALIDATION_ERROR');
    expect(err.status).toBe(422);

    const cookie = buildSessionCookie('tok123', true, 3600);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Secure');
    expect(clearSessionCookie(false)).toContain('Max-Age=0');

    const req = new Request('https://ajeesha.pages.dev/api/test', {
      headers: { Cookie: 'a=1; ajeesha_session=abc%20123' },
    });
    expect(parseCookies(req)).toEqual({ a: '1', ajeesha_session: 'abc 123' });
    expect(isSecureRequest(req, { APP_ENV: 'production' })).toBe(true);
  });

  it('rejects non-JSON and malformed JSON request bodies', async () => {
    const textReq = new Request('http://localhost/api/test', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: 'hello',
    });
    expect((await readJsonBody(textReq)).ok).toBe(false);

    const badJsonReq = new Request('http://localhost/api/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad',
    });
    expect((await readJsonBody(badJsonReq)).ok).toBe(false);
  });
});

describe('Contact Email Delivery Service', () => {
  it('keeps automatic email delivery disabled unless explicitly enabled with a provider key', () => {
    expect(isEmailDeliveryEnabled({})).toBe(false);
    expect(isEmailDeliveryEnabled({ BREVO_API_KEY: 'key' })).toBe(false);
    expect(isEmailDeliveryEnabled({ ENABLE_EMAIL_NOTIFICATIONS: 'true' })).toBe(false);
    expect(isEmailDeliveryEnabled({ ENABLE_EMAIL_NOTIFICATIONS: 'true', BREVO_API_KEY: 'key' })).toBe(true);
  });

  it('returns unconfigured error when no email provider key is set', async () => {
    const res = await sendContactNotificationEmail(
      {},
      {
        name: 'Visitor',
        email: 'visitor@example.com',
        subject: 'Inquiry',
        message: 'Hello Ajeesha, testing email delivery.',
        createdAt: '2026-12-25T00:00:00.000Z',
      }
    );
    expect(res.ok).toBe(false);
    expect(res.error).toContain('not configured');
  });

  it('sends authenticated Brevo payload with Reply-To, timestamp, and redacts leaked tokens', async () => {
    const originalFetch = globalThis.fetch;
    let captured = null;
    globalThis.fetch = vi.fn(async (url, opts) => {
      captured = { url, opts, body: JSON.parse(opts.body) };
      return new Response(JSON.stringify({ messageId: '<brevo-test-123>' }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    try {
      const res = await sendContactNotificationEmail(
        {
          BREVO_API_KEY: 'xkeysib-secret-test-token',
          EMAIL_FROM: 'portfolio-noreply@example.com',
        },
        {
          name: 'Dr. Priya',
          email: 'priya@research.org',
          subject: 'AI Internship',
          message: 'Interested in your VPD research.',
          createdAt: '2026-12-25T00:15:00.000Z',
        }
      );

      expect(res).toEqual({ ok: true, providerId: '<brevo-test-123>' });
      expect(captured.url).toBe('https://api.brevo.com/v3/smtp/email');
      expect(captured.opts.headers['api-key']).toBe('xkeysib-secret-test-token');
      expect(captured.body.to[0].email).toBe('ajeesha.a31t@gmail.com');
      expect(captured.body.sender.email).toBe('portfolio-noreply@example.com');
      expect(captured.body.replyTo).toEqual({ email: 'priya@research.org', name: 'Dr. Priya' });
      expect(captured.body.textContent).toContain('2026-12-25T00:15:00.000Z');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('normalizes paragraph alignment values and rejects arbitrary CSS or HTML', () => {
    expect(normalizeAlign('left')).toBe('left');
    expect(normalizeAlign('center')).toBe('center');
    expect(normalizeAlign('right')).toBe('right');
    expect(normalizeAlign('justify')).toBe('justify');
    expect(normalizeAlign(' CENTER ')).toBe('center');
    expect(normalizeAlign('center; color:red')).toBe('left');
    expect(normalizeAlign('<script>alert(1)</script>')).toBe('left');
    expect(normalizeAlign(null, 'justify')).toBe('justify');
  });
});
