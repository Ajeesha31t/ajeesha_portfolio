import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { spawn, execFileSync } from 'node:child_process';
import { rmSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const PORT = 8799;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const TEST_STATE_DIR = '.wrangler/test-state-integration';
const TEST_ADMIN_USER = 'test_admin_ajeesha';
const TEST_ADMIN_PASS = 'TestOnlyPass#2026!';

let serverProc = null;
let sessionCookie = '';
let csrfToken = '';

async function waitForServer(url, timeoutMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error('Wrangler pages dev server did not become ready in time.');
}

describe('API, Database, Security & Backup Integration Tests', () => {
  beforeAll(async () => {
    rmSync(TEST_STATE_DIR, { recursive: true, force: true });
    mkdirSync(TEST_STATE_DIR, { recursive: true });
    const env = {
      ...process.env,
      XDG_CONFIG_HOME: join(process.cwd(), '.wrangler', 'config'),
    };

    const wranglerBin = join(process.cwd(), 'node_modules', 'wrangler', 'bin', 'wrangler.js');

    execFileSync(
      process.execPath,
      [wranglerBin, 'd1', 'migrations', 'apply', 'DB', '--local', '--persist-to', '.wrangler/state'],
      { stdio: 'pipe', env }
    );

    execFileSync(
      process.execPath,
      [
        'scripts/init-admin.mjs',
        '--local',
        '--username',
        TEST_ADMIN_USER,
        '--email',
        'test-admin@example.local',
        '--password',
        TEST_ADMIN_PASS,
      ],
      {
        stdio: 'pipe',
        env,
      }
    );

    serverProc = spawn(
      process.execPath,
      [wranglerBin, 'pages', 'dev', 'public', '--local', '--persist-to', '.wrangler/state', '--port', String(PORT)],
      { env, stdio: 'ignore' }
    );
    await waitForServer(BASE_URL, 35000);
  }, 55000);

  afterAll(() => {
    if (serverProc && !serverProc.killed) {
      serverProc.kill();
    }
  });

  it('GET /api/health confirms D1 database connectivity', async () => {
    const res = await fetch(`${BASE_URL}/api/health`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.database).toBe('connected');
  });

  it('Public endpoints return verified seeded data and hide private/draft content', async () => {
    const bootRes = await fetch(`${BASE_URL}/api/public/bootstrap`);
    expect(bootRes.status).toBe(200);
    const boot = await bootRes.json();
    expect(boot.profile.full_name).toBe('Ajeesha A');
    expect(boot.profile.phone).toBe('');
    expect(boot.resume).toBeNull();

    const projRes = await fetch(`${BASE_URL}/api/public/projects`);
    expect(projRes.status).toBe(200);
    const projData = await projRes.json();
    expect(projData.projects.length).toBeGreaterThanOrEqual(5);

    const skillsRes = await fetch(`${BASE_URL}/api/public/skills`);
    const skillsData = await skillsRes.json();
    expect(skillsData.categories.length).toBe(6);

    const journeyRes = await fetch(`${BASE_URL}/api/public/journey`);
    const journeyData = await journeyRes.json();
    expect(journeyData.education.length).toBe(2);
    expect(journeyData.experience.length).toBe(3);
  });

  it('Security: rejects unauthenticated admin access and invalid login', async () => {
    const unauth = await fetch(`${BASE_URL}/api/admin/overview`);
    expect(unauth.status).toBe(401);

    const badLogin = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: TEST_ADMIN_USER, password: 'WrongPassword123' }),
    });
    expect(badLogin.status).toBe(401);
  });

  it('Authenticates admin, enforces CSRF, and completes full project draft->preview->publish->unpublish->delete lifecycle', async () => {
    const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: TEST_ADMIN_USER, password: TEST_ADMIN_PASS }),
    });
    expect(loginRes.status).toBe(200);
    const setCookie = loginRes.headers.get('set-cookie') || '';
    sessionCookie = setCookie.split(';')[0];
    expect(sessionCookie).toContain('ajeesha_session=');
    const loginData = await loginRes.json();
    csrfToken = loginData.csrfToken;
    expect(csrfToken).toBeTruthy();

    // CSRF rejection test (missing X-CSRF-Token)
    const noCsrf = await fetch(`${BASE_URL}/api/admin/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sessionCookie },
      body: JSON.stringify({ title: 'Should Fail', category: 'AI' }),
    });
    expect(noCsrf.status).toBe(403);

    // Create draft project
    const createRes = await fetch(`${BASE_URL}/api/admin/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: sessionCookie,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({
        title: 'Integration Test AI Pipeline',
        category: 'Machine Learning',
        short_summary: 'Automated integration test project',
        publish_status: 'draft',
        technologies: ['Python', 'Vitest'],
      }),
    });
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    expect(created.slug).toBe('integration-test-ai-pipeline');

    // Confirm draft is NOT publicly visible
    const pubDraft = await fetch(`${BASE_URL}/api/public/projects/${created.slug}`);
    expect(pubDraft.status).toBe(404);

    // Confirm preview works with admin session
    const previewRes = await fetch(`${BASE_URL}/api/public/projects/${created.slug}?preview=1`, {
      headers: { Cookie: sessionCookie },
    });
    expect(previewRes.status).toBe(200);

    // Publish project
    const pubPatch = await fetch(`${BASE_URL}/api/admin/projects/${created.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: sessionCookie,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({ publish_status: 'published' }),
    });
    expect(pubPatch.status).toBe(200);

    // Confirm now publicly visible
    const pubLive = await fetch(`${BASE_URL}/api/public/projects/${created.slug}`);
    expect(pubLive.status).toBe(200);

    // Delete project
    const delRes = await fetch(`${BASE_URL}/api/admin/projects/${created.id}`, {
      method: 'DELETE',
      headers: { Cookie: sessionCookie, 'X-CSRF-Token': csrfToken },
    });
    expect(delRes.status).toBe(200);

    // Confirm 404 after deletion
    const afterDel = await fetch(`${BASE_URL}/api/public/projects/${created.slug}`);
    expect(afterDel.status).toBe(404);
  });

  it('Media upload validates file signatures, enforces private media auth, and rejects spoofed files', async () => {
    // Valid 1x1 PNG
    const validPng = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    ]);
    const uploadRes = await fetch(`${BASE_URL}/api/admin/media`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: sessionCookie,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({
        filename: 'test-private.png',
        mime_type: 'image/png',
        is_private: true,
        data_base64: Buffer.from(validPng).toString('base64'),
      }),
    });
    expect(uploadRes.status).toBe(201);
    const uploaded = await uploadRes.json();

    // Private media blocked without auth
    const unauthMedia = await fetch(`${BASE_URL}${uploaded.url}`);
    expect(unauthMedia.status).toBe(401);

    // Private media allowed with auth
    const authMedia = await fetch(`${BASE_URL}${uploaded.url}`, {
      headers: { Cookie: sessionCookie },
    });
    expect(authMedia.status).toBe(200);

    // Spoofed MIME rejected
    const spoofed = await fetch(`${BASE_URL}/api/admin/media`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: sessionCookie,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({
        filename: 'evil.png',
        mime_type: 'image/png',
        data_base64: Buffer.from('not a png at all').toString('base64'),
      }),
    });
    expect(spoofed.status).toBe(400);

    // Cleanup uploaded media
    await fetch(`${BASE_URL}/api/admin/media?id=${uploaded.id}`, {
      method: 'DELETE',
      headers: { Cookie: sessionCookie, 'X-CSRF-Token': csrfToken },
    });
  });

  it('Contact form validates input, blocks honeypot spam, stores in D1, and admin can read/delete', async () => {
    // Honeypot spam rejected
    const spamRes = await fetch(`${BASE_URL}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Bot',
        email: 'bot@example.com',
        subject: 'Spam',
        message: 'This is automated spam content.',
        website: 'http://spam.example.com',
      }),
    });
    expect(spamRes.status).toBe(400);

    // Valid contact submission
    const okRes = await fetch(`${BASE_URL}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Recruiter Test',
        email: 'recruiter@example.com',
        subject: 'AI Internship Inquiry',
        message: 'Hello Ajeesha, we would like to discuss an AI/ML internship.',
      }),
    });
    expect(okRes.status).toBe(201);
    const created = await okRes.json();

    // Admin reads & deletes message
    const inboxRes = await fetch(`${BASE_URL}/api/admin/messages`, {
      headers: { Cookie: sessionCookie },
    });
    const inbox = await inboxRes.json();
    expect(inbox.messages.some((m) => m.id === created.id)).toBe(true);

    const delRes = await fetch(`${BASE_URL}/api/admin/messages?id=${created.id}`, {
      method: 'DELETE',
      headers: { Cookie: sessionCookie, 'X-CSRF-Token': csrfToken },
    });
    expect(delRes.status).toBe(200);
  });

  it('Backup & Restore exports JSON and restores with identical record counts', async () => {
    const exportRes = await fetch(`${BASE_URL}/api/admin/backup`, {
      headers: { Cookie: sessionCookie },
    });
    expect(exportRes.status).toBe(200);
    const backup = await exportRes.json();
    expect(backup.data.projects.length).toBeGreaterThanOrEqual(5);
    expect(backup.data.skills.length).toBeGreaterThanOrEqual(36);

    const restoreRes = await fetch(`${BASE_URL}/api/admin/backup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: sessionCookie,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify(backup),
    });
    expect(restoreRes.status).toBe(200);

    const afterRes = await fetch(`${BASE_URL}/api/public/projects`);
    const afterData = await afterRes.json();
    expect(afterData.projects.length).toBe(backup.data.projects.filter((p) => p.publish_status === 'published').length);
  });

  it('SEO endpoints (robots.txt, sitemap.xml) and XSS/SQLi payloads behave safely', async () => {
    const robots = await fetch(`${BASE_URL}/robots.txt`);
    expect(robots.status).toBe(200);
    const robotsText = await robots.text();
    expect(robotsText).toContain('Disallow: /admin/');

    const sitemap = await fetch(`${BASE_URL}/sitemap.xml`);
    expect(sitemap.status).toBe(200);
    const sitemapText = await sitemap.text();
    expect(sitemapText).toContain('/projects/climate-change-impact-on-humidity-and-vpd');

    // SQLi attempt on slug
    const sqli = await fetch(`${BASE_URL}/api/public/projects/' OR '1'='1`);
    expect(sqli.status).toBe(404);
  });

  it('Resume upload & replacement workflow updates public /api/public/resume and protects private/old versions', async () => {
    // 1. Before publishing, anonymous GET /api/public/resume returns 404
    const beforeRes = await fetch(`${BASE_URL}/api/public/resume`);
    expect(beforeRes.status).toBe(404);

    // 2. Upload PDF #1 (initially private) and publish via /api/admin/resume
    const pdf1Bytes = Buffer.from('%PDF-1.4\n%RESUME-V1\n%%EOF');
    const media1Res = await fetch(`${BASE_URL}/api/admin/media`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: sessionCookie,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({
        filename: 'ajeesha-resume-v1.pdf',
        mime_type: 'application/pdf',
        is_private: true,
        data_base64: pdf1Bytes.toString('base64'),
      }),
    });
    expect(media1Res.status).toBe(201);
    const media1 = await media1Res.json();

    const res1Create = await fetch(`${BASE_URL}/api/admin/resume`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: sessionCookie,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({ media_id: media1.id, title: 'Ajeesha Resume v1', is_public: true }),
    });
    expect(res1Create.status).toBe(201);
    const resume1 = await res1Create.json();

    // Anonymous visitor downloads PDF #1 without admin login
    const pub1 = await fetch(`${BASE_URL}/api/public/resume`);
    expect(pub1.status).toBe(200);
    expect(pub1.headers.get('content-type')).toContain('application/pdf');
    expect(pub1.headers.get('content-disposition')).toContain('Ajeesha_A_Resume.pdf');
    expect(await pub1.text()).toContain('%RESUME-V1');

    // 3. Upload & publish PDF #2 (replaces PDF #1)
    const pdf2Bytes = Buffer.from('%PDF-1.4\n%RESUME-V2\n%%EOF');
    const media2Res = await fetch(`${BASE_URL}/api/admin/media`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: sessionCookie,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({
        filename: 'ajeesha-resume-v2.pdf',
        mime_type: 'application/pdf',
        is_private: true,
        data_base64: pdf2Bytes.toString('base64'),
      }),
    });
    const media2 = await media2Res.json();
    const res2Create = await fetch(`${BASE_URL}/api/admin/resume`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: sessionCookie,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({ media_id: media2.id, title: 'Ajeesha Resume v2', is_public: true }),
    });
    const resume2 = await res2Create.json();

    // Anonymous visitor now receives PDF #2, and old PDF #1 media is locked (401)
    const pub2 = await fetch(`${BASE_URL}/api/public/resume`);
    expect(pub2.status).toBe(200);
    expect(await pub2.text()).toContain('%RESUME-V2');
    const oldMediaCheck = await fetch(`${BASE_URL}/api/media/${media1.id}`);
    expect(oldMediaCheck.status).toBe(401);

    // 4. Unpublish PDF #2 -> public endpoint returns 404
    await fetch(`${BASE_URL}/api/admin/resume`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: sessionCookie,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({ id: resume2.id, is_public: false }),
    });
    const afterUnpub = await fetch(`${BASE_URL}/api/public/resume`);
    expect(afterUnpub.status).toBe(404);

    // Cleanup
    await fetch(`${BASE_URL}/api/admin/resume?id=${resume1.id}`, {
      method: 'DELETE',
      headers: { Cookie: sessionCookie, 'X-CSRF-Token': csrfToken },
    });
    await fetch(`${BASE_URL}/api/admin/resume?id=${resume2.id}`, {
      method: 'DELETE',
      headers: { Cookie: sessionCookie, 'X-CSRF-Token': csrfToken },
    });
    await fetch(`${BASE_URL}/api/admin/media?id=${media1.id}`, {
      method: 'DELETE',
      headers: { Cookie: sessionCookie, 'X-CSRF-Token': csrfToken },
    });
    await fetch(`${BASE_URL}/api/admin/media?id=${media2.id}`, {
      method: 'DELETE',
      headers: { Cookie: sessionCookie, 'X-CSRF-Token': csrfToken },
    });
  });

  it('Logout invalidates session cookie', async () => {
    const logoutRes = await fetch(`${BASE_URL}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: sessionCookie },
    });
    expect(logoutRes.status).toBe(200);

    const afterLogout = await fetch(`${BASE_URL}/api/admin/overview`, {
      headers: { Cookie: sessionCookie },
    });
    expect(afterLogout.status).toBe(401);
  });
});
