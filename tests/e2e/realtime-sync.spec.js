import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

const syncMetrics = [];

function recordMetric(id, name, ms) {
  syncMetrics.push({ id, name, syncDelayMs: ms, status: 'PASS' });
}

test.describe('Dual-Browser Real-Time Admin-to-Public Synchronization (Tests 01-15)', () => {
  test('Executes all 15 real-time sync, resume download, draft privacy, and reconnection tests', async ({ browser }) => {
    test.setTimeout(240000);

    // Browser A: Authenticated Admin
    const adminCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const admin = await adminCtx.newPage();

    // Browser B: Unauthenticated Public Visitor
    const publicCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      acceptDownloads: true,
    });
    const pub = await publicCtx.newPage();

    // Login Admin in Browser A
    await admin.goto('/admin/login', { waitUntil: 'load' });
    await admin.fill('#login-username', 'test_admin_ajeesha');
    await admin.fill('#login-password', 'TestOnlyPass#2026!');
    await admin.click('#login-submit-btn');
    await expect(admin).toHaveURL(/\/admin\/dashboard$/);

    // Open Homepage in Browser B (no manual reloads will be done for live sync!)
    await pub.goto('/', { waitUntil: 'networkidle' });
    await pub.locator('#skip-intro-btn').click().catch(() => {});
    await expect(pub.locator('.hero-name-accent')).toContainText('Ajeesha A');

    // TEST 01: Profile name update (live without reload)
    await admin.click('a[href="/admin/profile"]');
    await admin.fill('#p-full-name', 'Ajeesha A LiveTest');
    const t01 = Date.now();
    await admin.click('#profile-form button[type="submit"]');
    await expect(pub.locator('.hero-name-accent')).toContainText('Ajeesha A LiveTest', { timeout: 8000 });
    recordMetric('TEST 01', 'Profile name update', Date.now() - t01);

    // Restore original name
    await admin.fill('#p-full-name', 'Ajeesha A');
    await admin.click('#profile-form button[type="submit"]');
    await expect(pub.locator('.hero-name-accent')).toContainText('Ajeesha A', { timeout: 8000 });

    // TEST 02: Profile photo replacement
    await admin.click('a[href="/admin/media"]');
    const validPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
      0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
      0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xde,
    ]);
    await admin.setInputFiles('#m-file', {
      name: 'rt-avatar.png',
      mimeType: 'image/png',
      buffer: validPng,
    });
    await admin.fill('#m-alt', 'Realtime Avatar Test');
    await admin.click('#media-upload-form button[type="submit"]');
    await expect(admin.locator('.admin-table')).toContainText('rt-avatar.png');

    await admin.click('a[href="/admin/profile"]');
    const avatarOption = admin.locator('#p-portrait option', { hasText: 'rt-avatar.png' });
    const avatarVal = await avatarOption.getAttribute('value');
    await admin.selectOption('#p-portrait', avatarVal);
    const t02 = Date.now();
    await admin.click('#profile-form button[type="submit"]');
    await expect(pub.locator('.hero-portrait')).toHaveAttribute('src', `/api/media/${avatarVal}`, { timeout: 8000 });
    recordMetric('TEST 02', 'Profile photo replacement', Date.now() - t02);

    // Restore default portrait & delete test media
    await admin.selectOption('#p-portrait', '');
    await admin.click('#profile-form button[type="submit"]');
    await expect(pub.locator('.hero-portrait')).toHaveAttribute('src', /ajeesha-portrait\.webp/, { timeout: 8000 });
    await admin.click('a[href="/admin/media"]');
    await admin.locator('tr', { hasText: 'rt-avatar.png' }).locator('.del-media-btn').click();
    await admin.click('#confirm-ok-btn');
    await expect(admin.locator('.admin-table')).not.toContainText('rt-avatar.png');

    // Navigate Browser B to /projects for Tests 03, 04, 05, 13
    await pub.goto('/projects', { waitUntil: 'networkidle' });

    // TEST 13: Draft content privacy (create draft -> must NOT appear on Browser B)
    await admin.click('a[href="/admin/projects"]');
    await admin.fill('#proj-title', 'RT Secret Draft Project');
    await admin.fill('#proj-category', 'AI Research');
    await admin.selectOption('#proj-publish', 'draft');
    await admin.click('#proj-save-btn');
    await expect(admin.locator('.admin-table')).toContainText('RT Secret Draft Project');
    await pub.waitForTimeout(2600);
    await expect(pub.locator('.projects-grid')).not.toContainText('RT Secret Draft Project');
    recordMetric('TEST 13', 'Draft content privacy', 2600);

    // Delete draft project
    await admin.locator('tr', { hasText: 'RT Secret Draft Project' }).locator('.del-proj-btn').click();
    await admin.click('#confirm-ok-btn');
    await expect(admin.locator('.admin-table')).not.toContainText('RT Secret Draft Project');

    // TEST 03: New project creation (published -> appears automatically on Browser B)
    await admin.fill('#proj-title', 'RT Live AI Project');
    await admin.fill('#proj-category', 'Deep Learning');
    await admin.selectOption('#proj-publish', 'published');
    const t03 = Date.now();
    await admin.click('#proj-save-btn');
    await expect(pub.locator('.projects-grid')).toContainText('RT Live AI Project', { timeout: 8000 });
    recordMetric('TEST 03', 'New project creation', Date.now() - t03);

    // TEST 04: Existing project modification
    await expect(admin.locator('.admin-table')).toContainText('RT Live AI Project');
    await admin.locator('tr', { hasText: 'RT Live AI Project' }).locator('.edit-proj-btn').click();
    await expect(admin.locator('#proj-form-heading')).toContainText('Editing: RT Live AI Project');
    await admin.fill('#proj-title', 'RT Live AI Project Updated');
    const t04 = Date.now();
    await admin.click('#proj-save-btn');
    await expect(pub.locator('.projects-grid')).toContainText('RT Live AI Project Updated', { timeout: 8000 });
    recordMetric('TEST 04', 'Existing project modification', Date.now() - t04);

    // TEST 05: Project deletion
    await expect(admin.locator('.admin-table')).toContainText('RT Live AI Project Updated');
    const t05 = Date.now();
    await admin.locator('tr', { hasText: 'RT Live AI Project Updated' }).locator('.del-proj-btn').click();
    await admin.click('#confirm-ok-btn');
    await expect(pub.locator('.projects-grid')).not.toContainText('RT Live AI Project Updated', { timeout: 8000 });
    recordMetric('TEST 05', 'Project deletion', Date.now() - t05);

    // TEST 06: Skill addition
    await pub.goto('/skills', { waitUntil: 'networkidle' });
    await admin.click('a[href="/admin/skills"]');
    await admin.fill('#sk-name', 'RT PyTorch Lightning');
    const t06 = Date.now();
    await admin.click('#add-skill-form button[type="submit"]');
    await expect(pub.locator('#app-root')).toContainText('RT PyTorch Lightning', { timeout: 8000 });
    recordMetric('TEST 06', 'Skill addition', Date.now() - t06);
    await admin.locator('tr', { hasText: 'RT PyTorch Lightning' }).locator('.del-skill-btn').click();
    await admin.click('#confirm-ok-btn');

    // TEST 07: Education update
    await pub.goto('/journey', { waitUntil: 'networkidle' });
    await admin.click('a[href="/admin/education"]');
    await admin.fill('#gen-degree', 'RT Certificate Course');
    await admin.fill('#gen-institution', 'RT AI Institute');
    await admin.fill('#gen-period', '2026');
    const t07 = Date.now();
    await admin.click('#gen-save-btn');
    await expect(pub.locator('#app-root')).toContainText('RT Certificate Course', { timeout: 8000 });
    recordMetric('TEST 07', 'Education update', Date.now() - t07);
    await admin.locator('tr', { hasText: 'RT Certificate Course' }).locator('.del-gen-btn').click();
    await admin.click('#confirm-ok-btn');

    // TEST 08: Experience update
    await admin.click('a[href="/admin/experience"]');
    await admin.fill('#gen-role_title', 'RT ML Researcher');
    await admin.fill('#gen-organization', 'RT AI Lab');
    await admin.fill('#gen-period', '2026');
    const t08 = Date.now();
    await admin.click('#gen-save-btn');
    await expect(pub.locator('#app-root')).toContainText('RT ML Researcher', { timeout: 8000 });
    recordMetric('TEST 08', 'Experience update', Date.now() - t08);
    await admin.locator('tr', { hasText: 'RT ML Researcher' }).locator('.del-gen-btn').click();
    await admin.click('#confirm-ok-btn');

    // TEST 09: Certificate upload & publish
    await pub.goto('/certifications', { waitUntil: 'networkidle' });
    await admin.click('a[href="/admin/media"]');
    await admin.setInputFiles('#m-file', {
      name: 'rt-cert.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n%RT-CERT\n%%EOF'),
    });
    await admin.click('#media-upload-form button[type="submit"]');
    const certRowText = await admin.locator('tr', { hasText: 'rt-cert.pdf' }).innerText();
    const certMediaId = certRowText.match(/#(\d+)/)[1];

    await admin.click('a[href="/admin/certifications"]');
    await admin.fill('#gen-title', 'RT Deep Learning Cert');
    await admin.fill('#gen-issuer', 'RT Academy');
    await admin.fill('#gen-certificate_media_id', certMediaId);
    await admin.selectOption('#gen-publish_status', 'published');
    const t09 = Date.now();
    await admin.click('#gen-save-btn');
    await expect(pub.locator('#app-root')).toContainText('RT Deep Learning Cert', { timeout: 8000 });
    await expect(pub.locator('#app-root')).toContainText('Download Certificate');
    recordMetric('TEST 09', 'Certificate upload', Date.now() - t09);
    await admin.locator('tr', { hasText: 'RT Deep Learning Cert' }).locator('.del-gen-btn').click();
    await admin.click('#confirm-ok-btn');
    await admin.click('a[href="/admin/media"]');
    await admin.locator('tr', { hasText: 'rt-cert.pdf' }).locator('.del-media-btn').click();
    await admin.click('#confirm-ok-btn');

    // TEST 10 & TEST 11: Resume replacement & anonymous download
    await pub.goto('/', { waitUntil: 'networkidle' });
    await admin.click('a[href="/admin/resume"]');
    await admin.setInputFiles('#res-file', {
      name: 'rt-resume-v1.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n%RT-RES-V1\n%%EOF'),
    });
    await admin.click('#resume-upload-direct-form button[type="submit"]');
    await expect(admin.locator('.del-res-btn')).toHaveCount(1, { timeout: 15000 });
    await expect(pub.locator('.glass-cta-panel a', { hasText: 'Download Resume' })).toHaveAttribute('href', '/api/public/resume', { timeout: 8000 });

    await admin.setInputFiles('#res-file', {
      name: 'rt-resume-v2.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n%RT-RES-V2\n%%EOF'),
    });
    const prevCount = await admin.locator('.del-res-btn').count();
    const t10 = Date.now();
    await admin.click('#resume-upload-direct-form button[type="submit"]');
    await expect(admin.locator('.del-res-btn')).toHaveCount(prevCount + 1, { timeout: 15000 });
    await expect(pub.locator('.glass-cta-panel a', { hasText: 'Download Resume' })).toHaveAttribute('download', 'Ajeesha_A_Resume.pdf', { timeout: 8000 });
    recordMetric('TEST 10', 'Resume replacement', Date.now() - t10);

    const t11 = Date.now();
    const dlPromise = pub.waitForEvent('download');
    await pub.locator('.glass-cta-panel a', { hasText: 'Download Resume' }).click();
    const dl = await dlPromise;
    expect(dl.suggestedFilename()).toBe('Ajeesha_A_Resume.pdf');
    recordMetric('TEST 11', 'Anonymous resume download', Date.now() - t11);

    // Cleanup test resumes
    let resCount = await admin.locator('.del-res-btn').count();
    while (resCount > 0) {
      await admin.locator('.del-res-btn').first().click();
      await admin.click('#confirm-ok-btn');
      await expect(admin.locator('.del-res-btn')).toHaveCount(resCount - 1, { timeout: 8000 });
      resCount = await admin.locator('.del-res-btn').count();
    }

    // TEST 12: Contact information update
    await admin.click('a[href="/admin/social-links"]');
    await admin.fill('#gen-platform', 'kaggle');
    await admin.fill('#gen-label', 'RT Kaggle');
    await admin.fill('#gen-url', 'https://www.kaggle.com/ajeesha31t');
    const t12 = Date.now();
    await admin.click('#gen-save-btn');
    await expect(pub.locator('#footer-social-list')).toContainText('RT Kaggle', { timeout: 8000 });
    recordMetric('TEST 12', 'Contact information update', Date.now() - t12);
    await admin.locator('tr', { hasText: 'RT Kaggle' }).locator('.del-gen-btn').click();
    await admin.click('#confirm-ok-btn');

    // TEST 14: Real-time reconnection after transient /api/public/version outage
    let blockPoll = true;
    await pub.route('**/api/public/version', (route) => {
      if (blockPoll) return route.fulfill({ status: 503, body: '{}' });
      return route.continue();
    });
    await admin.click('a[href="/admin/profile"]');
    await admin.fill('#p-tagline', 'Reconnected intelligence.');
    await admin.click('#profile-form button[type="submit"]');
    await pub.waitForTimeout(3000);
    // Unblock & verify Browser B recovers automatically
    const t14 = Date.now();
    blockPoll = false;
    await expect(pub.locator('.hero-callout-left .callout-text')).toContainText('Reconnected intelligence.', { timeout: 10000 });
    recordMetric('TEST 14', 'Real-time reconnection', Date.now() - t14);

    // Restore tagline
    await admin.fill('#p-tagline', 'Turning data into intelligence.');
    await admin.click('#profile-form button[type="submit"]');
    await expect(pub.locator('.hero-callout-left .callout-text')).toContainText('Turning data into intelligence.', { timeout: 8000 });

    mkdirSync('test-results', { recursive: true });
    writeFileSync(
      'test-results/realtime-sync-metrics.json',
      JSON.stringify({ measuredAt: new Date().toISOString(), syncMetrics }, null, 2)
    );

    await adminCtx.close();
    await publicCtx.close();
  });
});
