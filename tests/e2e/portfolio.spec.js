import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const PUBLIC_ROUTES = [
  { path: '/', heading: 'Ajeesha A' },
  { path: '/about', heading: 'Ajeesha A' },
  { path: '/projects', heading: 'Projects' },
  { path: '/skills', heading: 'Technical Skills' },
  { path: '/journey', heading: 'Education & Experience' },
  { path: '/research', heading: 'Research' },
  { path: '/certifications', heading: 'Certifications & Achievements' },
  { path: '/contact', heading: 'Get in Touch' },
  { path: '/privacy', heading: 'Privacy Policy' },
];

const VIEWPORTS = [
  { name: 'mobile-320', width: 320, height: 568 },
  { name: 'mobile-360', width: 360, height: 740 },
  { name: 'mobile-375', width: 375, height: 812 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'mobile-414', width: 414, height: 896 },
  { name: 'mobile-430', width: 430, height: 932 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'desktop-1024', width: 1024, height: 768 },
  { name: 'desktop-1280', width: 1280, height: 800 },
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'desktop-1920', width: 1920, height: 1080 },
  { name: 'desktop-2560', width: 2560, height: 1440 },
];

test.describe('Public Portfolio E2E, Accessibility & Responsive Audits', () => {
  test('All public routes render without console/network errors, support refresh & back/forward', async ({ page }) => {
    test.setTimeout(90000);
    const consoleErrors = [];
    const failedRequests = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('requestfailed', (req) => {
      failedRequests.push(`${req.url()}: ${req.failure()?.errorText}`);
    });

    for (const route of PUBLIC_ROUTES) {
      await page.goto(route.path, { waitUntil: 'networkidle' });
      await expect(page.locator('h1').first()).toContainText(route.heading);
      if (route.path === '/') {
        await page.waitForFunction(() => {
          const s = document.getElementById('hero-3d-stage');
          return s && s.dataset.renderMode !== 'pending';
        });
      }
      await page.reload({ waitUntil: 'networkidle' });
      await expect(page.locator('h1').first()).toContainText(route.heading);
    }

    // Navigation click & back/forward
    await page.goto('/', { waitUntil: 'networkidle' });
    const skipBtn = page.locator('#skip-intro-btn');
    if (await skipBtn.isVisible()) await skipBtn.click();
    await page.click('a[href="/projects"]');
    await expect(page).toHaveURL(/\/projects$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await page.goForward();
    await expect(page).toHaveURL(/\/projects$/);

    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);

    // Custom 404
    await page.goto('/non-existent-route-check', { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toContainText('Page Not Found');
  });

  test('Responsive layout has zero horizontal overflow across viewports and captures screenshots', async ({ page }) => {
    test.setTimeout(150000);
    await page.goto('/', { waitUntil: 'load' });
    const skipBtn = page.locator('#skip-intro-btn');
    if (await skipBtn.isVisible()) {
      await skipBtn.click();
    }
    await page.locator('#opening-overlay').waitFor({ state: 'hidden', timeout: 4000 });
    await page.waitForTimeout(350);

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(120);

      const overflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth;
      });
      expect(overflow, `Horizontal overflow at ${vp.name}`).toBe(false);
    }

    // Capture desktop (1440), tablet (768) and mobile (375) screenshots of public pages
    const subRoutes = ['/', '/about', '/projects', '/projects/climate-change-impact-on-humidity-and-vpd', '/skills', '/journey', '/research', '/certifications', '/contact', '/privacy'];
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const route of subRoutes) {
      await page.goto(route, { waitUntil: 'load' });
      await page.waitForTimeout(route === '/' ? 1600 : 400);
      if (route !== '/') {
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await page.waitForTimeout(350);
        await page.evaluate(() => window.scrollTo(0, 0));
      }
      const slugName = route === '/' ? 'home-final-desktop' : `${route.replace(/\//g, '_').replace(/^_/, '')}-desktop`;
      await page.screenshot({ path: `reports/screenshots/${slugName}.png`, fullPage: route !== '/' });
    }

    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/', { waitUntil: 'load' });
    await page.waitForTimeout(1600);
    await page.screenshot({ path: 'reports/screenshots/home-final-tablet.png', fullPage: false });

    await page.setViewportSize({ width: 375, height: 812 });
    for (const route of subRoutes) {
      await page.goto(route, { waitUntil: 'load' });
      await page.waitForTimeout(route === '/' ? 1600 : 400);
      if (route !== '/') {
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await page.waitForTimeout(350);
        await page.evaluate(() => window.scrollTo(0, 0));
      }
      const slugName = route === '/' ? 'home-final-mobile' : `${route.replace(/\//g, '_').replace(/^_/, '')}-mobile`;
      await page.screenshot({ path: `reports/screenshots/${slugName}.png`, fullPage: route !== '/' });
    }
  });

  test('WCAG 2.2 AA Accessibility audit via Axe on key public pages', async ({ page }) => {
    for (const path of ['/', '/about', '/projects', '/skills', '/contact']) {
      await page.goto(path, { waitUntil: 'networkidle' });
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      const criticalOrSerious = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );
      expect(criticalOrSerious, `A11y violations on ${path}: ${JSON.stringify(criticalOrSerious)}`).toEqual([]);
    }
  });

  test('Admin E2E workflow: login, create draft, preview, publish, verify public, delete, logout', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    await page.goto('/admin/login', { waitUntil: 'load' });
    await page.locator('#login-username').waitFor({ state: 'visible', timeout: 10000 });
    await page.screenshot({ path: 'reports/screenshots/admin-login.png' });

    await page.fill('#login-username', 'test_admin_ajeesha');
    await page.fill('#login-password', 'TestOnlyPass#2026!');
    await page.click('#login-submit-btn');

    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    await expect(page.locator('h1')).toContainText('Dashboard Overview');
    await page.screenshot({ path: 'reports/screenshots/admin-dashboard.png' });

    // Navigate to Projects
    await page.click('a[href="/admin/projects"]');
    await expect(page).toHaveURL(/\/admin\/projects$/);
    await page.fill('#proj-title', 'E2E Test Portfolio Project');
    await page.fill('#proj-category', 'AI / Testing');
    await page.selectOption('#proj-publish', 'draft');
    await page.click('#proj-save-btn');

    await expect(page.locator('.admin-table')).toContainText('E2E Test Portfolio Project');

    // Publish it
    const row = page.locator('tr', { hasText: 'E2E Test Portfolio Project' });
    await row.locator('.status-proj-btn').click();
    await expect(row).toContainText('published');

    // Verify public site shows it
    await page.goto('/projects', { waitUntil: 'networkidle' });
    await expect(page.locator('.projects-grid')).toContainText('E2E Test Portfolio Project');

    // Return to admin and delete it
    await page.goto('/admin/projects', { waitUntil: 'networkidle' });
    const rowAgain = page.locator('tr', { hasText: 'E2E Test Portfolio Project' });
    await rowAgain.locator('.del-proj-btn').click();
    await page.click('#confirm-ok-btn');
    await expect(page.locator('.admin-table')).not.toContainText('E2E Test Portfolio Project');

    // Logout and verify blocked
    await page.click('#admin-logout-btn');
    await expect(page).toHaveURL(/\/admin\/login$/);
    await context.close();
  });

  test('Incognito resume upload, publish, anonymous download (desktop & mobile), and cleanup', async ({ browser }) => {
    test.setTimeout(90000);
    // 1. Admin logs in and uploads + publishes a sample PDF directly in /admin/resume
    const adminCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const adminPage = await adminCtx.newPage();
    await adminPage.goto('/admin/login', { waitUntil: 'load' });
    await adminPage.fill('#login-username', 'test_admin_ajeesha');
    await adminPage.fill('#login-password', 'TestOnlyPass#2026!');
    await adminPage.click('#login-submit-btn');
    await expect(adminPage).toHaveURL(/\/admin\/dashboard$/);

    await adminPage.click('a[href="/admin/resume"]');
    await expect(adminPage).toHaveURL(/\/admin\/resume$/);
    await adminPage.setInputFiles('#res-file', {
      name: 'e2e-resume.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n%E2E-RESUME-TEST\n%%EOF'),
    });
    await adminPage.click('#resume-upload-direct-form button[type="submit"]');
    await expect(adminPage.locator('.admin-table')).toContainText('Public', { timeout: 15000 });

    // 2. Incognito visitor (desktop) downloads from homepage Download Resume button
    const guestDesktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
    const guestPage = await guestDesktop.newPage();
    await guestPage.goto('/', { waitUntil: 'load' });
    await guestPage.locator('#skip-intro-btn').click().catch(() => {});
    const dlPromise = guestPage.waitForEvent('download');
    await guestPage.locator('.glass-cta-panel a', { hasText: 'Download Resume' }).click();
    const download = await dlPromise;
    expect(download.suggestedFilename()).toBe('Ajeesha_A_Resume.pdf');

    // Also verify /resume is no longer a public page (returns 404)
    await guestPage.goto('/resume', { waitUntil: 'load' });
    await expect(guestPage.locator('h1')).toContainText('Page Not Found');
    await guestDesktop.close();

    // 3. Incognito visitor (mobile 375px) downloads from homepage
    const guestMobile = await browser.newContext({ viewport: { width: 375, height: 812 }, acceptDownloads: true });
    const mobilePage = await guestMobile.newPage();
    await mobilePage.goto('/', { waitUntil: 'load' });
    await mobilePage.locator('#skip-intro-btn').click().catch(() => {});
    const mobDlPromise = mobilePage.waitForEvent('download');
    await mobilePage.locator('.glass-cta-panel a', { hasText: 'Download Resume' }).click();
    const mobDownload = await mobDlPromise;
    expect(mobDownload.suggestedFilename()).toBe('Ajeesha_A_Resume.pdf');
    await guestMobile.close();

    // 3b. Toggle resume to Private -> verify subsequent unauthorized downloads are blocked (404 /api/public/resume & 401 /api/media/:id)
    const resumeMediaHref = await adminPage.locator('.admin-table a', { hasText: 'View PDF' }).first().getAttribute('href');
    await adminPage.locator('.toggle-res-btn', { hasText: 'Make Private' }).first().click();
    await expect(adminPage.locator('.toggle-res-btn', { hasText: 'Make Public' }).first()).toBeVisible({ timeout: 30000 });
    const guestBlocked = await browser.newContext();
    const pubResumeRes = await guestBlocked.request.get('/api/public/resume');
    expect(pubResumeRes.status()).toBe(404);
    if (resumeMediaHref) {
      const privMediaRes = await guestBlocked.request.get(resumeMediaHref);
      expect(privMediaRes.status()).toBe(401);
    }
    await guestBlocked.close();

    // 4. Cleanup test resume in admin
    await adminPage.locator('.del-res-btn').first().click();
    await adminPage.click('#confirm-ok-btn');
    await adminCtx.close();
  });

  test('Animation completion, session-once opening, fonts loaded, and reduced-motion behavior', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();

    await page.goto('/', { waitUntil: 'networkidle' });
    // Opening overlay should auto-complete within 2.5s and set sessionStorage
    await page.locator('#opening-overlay').waitFor({ state: 'hidden', timeout: 3000 });
    const seen = await page.evaluate(() => sessionStorage.getItem('ajeesha_intro_seen'));
    expect(seen).toBe('1');

    // Wait for 3D stage to finish initializing ('webgl' or 'fallback')
    await page.waitForFunction(() => {
      const s = document.getElementById('hero-3d-stage');
      return s && s.dataset.renderMode !== 'pending';
    });

    // Verify local Plus Jakarta Sans, Manrope, and JetBrains Mono fonts loaded + 3D stage active
    const fontAnd3D = await page.evaluate(async () => {
      await document.fonts.ready;
      const loaded = Array.from(document.fonts).map((f) => f.family.replace(/['"]/g, ''));
      const stage = document.getElementById('hero-3d-stage');
      const canvas = stage?.querySelector('.hero-3d-canvas');
      return {
        hasPlusJakarta: loaded.includes('Plus Jakarta Sans'),
        hasManrope: loaded.includes('Manrope'),
        hasJetBrainsMono: loaded.includes('JetBrains Mono'),
        renderMode: stage?.dataset?.renderMode || '',
        canvasWidth: canvas ? canvas.clientWidth : 0,
      };
    });
    expect(fontAnd3D.hasPlusJakarta).toBe(true);
    expect(fontAnd3D.hasManrope).toBe(true);
    expect(fontAnd3D.hasJetBrainsMono).toBe(true);
    expect(['webgl', 'fallback']).toContain(fontAnd3D.renderMode);

    // Verify Glass CTA panel (Explore Work) is visible on homepage (Download Resume hidden when no public resume)
    await expect(page.locator('.glass-cta-panel', { hasText: 'Explore Work' })).toBeVisible();

    // Verify explicit WebGL fallback mode (?fallback3d=1)
    await page.goto('/?fallback3d=1', { waitUntil: 'load' });
    await page.waitForTimeout(300);
    await expect(page.locator('#hero-3d-stage')).toHaveAttribute('data-render-mode', 'fallback');
    await page.screenshot({ path: 'reports/screenshots/home-3d-fallback.png', fullPage: false });
    await context.close();

    // Reduced-motion context: opening overlay must stay hidden immediately
    const rmContext = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      reducedMotion: 'reduce',
    });
    const rmPage = await rmContext.newPage();
    await rmPage.goto('/', { waitUntil: 'networkidle' });
    await expect(rmPage.locator('#opening-overlay')).toBeHidden();
    await expect(rmPage.locator('.hero-title')).toBeVisible();
    await rmContext.close();
  });

  test('Hero AI & DATA SCIENCE heading maintains >= 48px gap above 3D arch on desktop and mobile', async ({ browser }) => {
    // Desktop 1440x900
    const desktopCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const desktopPage = await desktopCtx.newPage();
    await desktopPage.goto('/', { waitUntil: 'networkidle' });
    await desktopPage.locator('#opening-overlay').waitFor({ state: 'hidden', timeout: 3000 });
    await desktopPage.waitForFunction(() => {
      const s = document.getElementById('hero-3d-stage');
      return s && s.dataset.renderMode !== 'pending';
    });
    await desktopPage.waitForTimeout(1400);

    const desktopGap = await desktopPage.evaluate(() => {
      const role = document.querySelector('.hero-subtitle-role');
      const stage = document.getElementById('hero-3d-stage');
      const target = stage?.querySelector('.hero-3d-canvas') || stage?.querySelector('.portal-arch-outer') || stage;
      return target.getBoundingClientRect().top - role.getBoundingClientRect().bottom;
    });
    expect(desktopGap).toBeGreaterThanOrEqual(48);
    await desktopPage.screenshot({ path: 'reports/screenshots/home-final-desktop.png', fullPage: false });

    // Also verify fallback mode >= 48px gap
    await desktopPage.goto('/?fallback3d=1', { waitUntil: 'load' });
    await desktopPage.waitForTimeout(400);
    const fallbackGap = await desktopPage.evaluate(() => {
      const role = document.querySelector('.hero-subtitle-role');
      const arch = document.querySelector('.portal-arch-outer');
      return arch.getBoundingClientRect().top - role.getBoundingClientRect().bottom;
    });
    expect(fallbackGap).toBeGreaterThanOrEqual(48);
    await desktopCtx.close();

    // Mobile 375x812
    const mobileCtx = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const mobilePage = await mobileCtx.newPage();
    await mobilePage.goto('/', { waitUntil: 'networkidle' });
    await mobilePage.locator('#opening-overlay').waitFor({ state: 'hidden', timeout: 3000 });
    await mobilePage.waitForFunction(() => {
      const s = document.getElementById('hero-3d-stage');
      return s && s.dataset.renderMode !== 'pending';
    });
    await mobilePage.waitForTimeout(1400);

    const mobileGap = await mobilePage.evaluate(() => {
      const role = document.querySelector('.hero-subtitle-role');
      const stage = document.getElementById('hero-3d-stage');
      const target = stage?.querySelector('.hero-3d-canvas') || stage?.querySelector('.portal-arch-outer') || stage;
      return target.getBoundingClientRect().top - role.getBoundingClientRect().bottom;
    });
    expect(mobileGap).toBeGreaterThanOrEqual(48);
    await mobilePage.screenshot({ path: 'reports/screenshots/home-final-mobile.png', fullPage: false });
    await mobileCtx.close();
  });

  test('Contact form handles validation, normal/autofill submission, duplicate guard, spam rejection, and admin inbox persistence', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();

    await page.goto('/contact', { waitUntil: 'networkidle' });

    // Verify honeypot is immune to accidental autofill (readonly and not named "website")
    await expect(page.locator('#contact-hp-ref')).toHaveAttribute('readonly', '');
    await expect(page.locator('input[name="website"]')).toHaveCount(0);

    // 1. Invalid inputs produce clear field validation errors (never "Spam detected")
    await page.fill('#contact-name', 'A');
    await page.click('#contact-submit-btn');
    await expect(page.locator('#contact-feedback')).toContainText('at least 2 characters');

    await page.fill('#contact-name', 'Recruiter QA');
    await page.fill('#contact-email', 'not-an-email');
    await page.click('#contact-submit-btn');
    await expect(page.locator('#contact-feedback')).toContainText('valid email address');

    // 2. Legitimate submission (simulating fast browser autofill) succeeds in saving to DB
    // Hybrid mode: shows "Message received successfully", "Email notifications disabled", and prefilled mailto button
    const uniqueSubj = `E2E Contact ${Date.now()}`;
    await page.fill('#contact-email', 'recruiter.qa@example.com');
    await page.fill('#contact-subject', uniqueSubj);
    await page.fill('#contact-message', 'Hello Ajeesha, we would like to schedule an AI/ML interview.');
    await page.click('#contact-submit-btn');
    await expect(page.locator('#contact-feedback .alert-success')).toContainText('Message received successfully.', { timeout: 8000 });
    await expect(page.locator('#contact-feedback')).toContainText('Email notifications disabled');
    await expect(page.locator('#contact-feedback')).not.toContainText('Email sent successfully');
    const mailtoHref = await page.locator('#open-email-client-btn').getAttribute('href');
    expect(mailtoHref).toContain('mailto:');
    expect(mailtoHref).toContain(encodeURIComponent(uniqueSubj));
    expect(mailtoHref).toContain(encodeURIComponent('Hello Ajeesha, we would like to schedule an AI/ML interview.'));

    // 3. Duplicate submission within 60s is cleanly prevented
    await page.fill('#contact-name', 'Recruiter QA');
    await page.fill('#contact-email', 'recruiter.qa@example.com');
    await page.fill('#contact-subject', uniqueSubj);
    await page.fill('#contact-message', 'Hello Ajeesha, we would like to schedule an AI/ML interview.');
    await page.click('#contact-submit-btn');
    await expect(page.locator('#contact-feedback .alert-error')).toContainText('already received', { timeout: 8000 });

    // 4. Genuine spam (API honeypot filled) is still rejected
    const spamRes = await page.request.post('/api/contact', {
      data: {
        name: 'Spam Bot',
        email: 'bot@spam.example',
        subject: 'Buy now',
        message: 'Automated spam message content here.',
        hp_ref: 'http://spam.example',
      },
    });
    expect(spamRes.status()).toBe(400);

    // 5. Verify saved message appears in Admin Inbox and clean up
    await page.goto('/admin/login', { waitUntil: 'load' });
    await page.fill('#login-username', 'test_admin_ajeesha');
    await page.fill('#login-password', 'TestOnlyPass#2026!');
    await page.click('#login-submit-btn');
    await expect(page).toHaveURL(/\/admin\/dashboard$/);

    await page.click('a[href="/admin/messages"]');
    const msgRow = page.locator('tr', { hasText: uniqueSubj }).first();
    await expect(msgRow).toBeVisible({ timeout: 8000 });
    await expect(msgRow).toContainText('Email notifications disabled');
    await expect(msgRow.locator('.retry-email-btn')).toHaveCount(0);
    await msgRow.locator('.msg-status-btn').click();
    await expect(page.locator('tr', { hasText: uniqueSubj }).first()).toContainText('read');
    await page.locator('tr', { hasText: uniqueSubj }).first().locator('.del-msg-btn').click();
    await page.click('#confirm-ok-btn');
    await expect(page.locator('tr', { hasText: uniqueSubj })).toHaveCount(0, { timeout: 8000 });

    await context.close();
  });

  test('Dynamic branding, no trailing dot on name, paragraph alignment, and logo management sync', async ({ browser }) => {
    test.setTimeout(90000);
    // 1x1 transparent PNG
    const transparentPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
      'base64'
    );

    const adminCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const adminPage = await adminCtx.newPage();
    await adminPage.goto('/admin/login', { waitUntil: 'load' });
    await adminPage.fill('#login-username', 'test_admin_ajeesha');
    await adminPage.fill('#login-password', 'TestOnlyPass#2026!');
    await adminPage.click('#login-submit-btn');
    await expect(adminPage).toHaveURL(/\/admin\/dashboard$/);

    // 1. Capture original Site Title & Full Name
    await adminPage.click('a[href="/admin/settings"]');
    await expect(adminPage).toHaveURL(/\/admin\/settings$/);
    const origSiteTitle = await adminPage.inputValue('#s-title');

    await adminPage.click('a[href="/admin/profile"]');
    await expect(adminPage).toHaveURL(/\/admin\/profile$/);
    const origFullName = await adminPage.inputValue('#p-full-name');

    try {
      // 2. Update Full Name and paragraph alignments
      await adminPage.fill('#p-full-name', 'Ajeesha Brand QA');
      await adminPage.locator('.align-toolbar[data-align-toolbar="tagline_align"] button[data-align-value="center"]').click();
      await adminPage.locator('.align-toolbar[data-align-toolbar="bio_intro_align"] button[data-align-value="justify"]').click();
      await adminPage.click('#profile-form button[type="submit"]');
      await expect(adminPage.locator('#admin-toast')).toContainText('Profile saved', { timeout: 10000 });

      // 3. Update Site Title and upload transparent PNG logo
      await adminPage.click('a[href="/admin/settings"]');
      await expect(adminPage).toHaveURL(/\/admin\/settings$/);
      await adminPage.fill('#s-title', 'Ajeesha QA Portfolio');
      await adminPage.click('#settings-form button[type="submit"]');
      await expect(adminPage.locator('#admin-toast')).toContainText('Settings updated', { timeout: 10000 });

      await adminPage.fill('#logo-width', '48');
      await adminPage.fill('#logo-height', '48');
      await adminPage.fill('#logo-alt-text', 'QA Custom Logo');
      await adminPage.setInputFiles('#logo-file', {
        name: 'qa-logo.png',
        mimeType: 'image/png',
        buffer: transparentPng,
      });
      await adminPage.click('#logo-upload-btn');
      await expect(adminPage.locator('#admin-toast')).toContainText('Website logo uploaded', { timeout: 15000 });
      await expect(adminPage.locator('.admin-sidebar img.site-brand-logo')).toBeVisible();

      // 4. Verify in unauthenticated public desktop & mobile contexts
      const guestCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const guestPage = await guestCtx.newPage();
      await guestPage.goto('/', { waitUntil: 'networkidle' });
      await guestPage.locator('#skip-intro-btn').click().catch(() => {});

      await expect(guestPage).toHaveTitle(/Ajeesha QA Portfolio/);
      const heroNameText = (await guestPage.locator('.hero-name-accent').textContent()) || '';
      expect(heroNameText.trim()).toBe('Ajeesha Brand QA');
      expect(heroNameText.trim().endsWith('.')).toBe(false);
      await expect(guestPage.locator('.callout-text').first()).toHaveClass(/text-align-center/);
      await expect(guestPage.locator('#footer-brand-link img.site-brand-logo')).toBeVisible();
      await expect(guestPage.locator('#footer-copyright-name')).toHaveText('Ajeesha Brand QA');

      await guestPage.goto('/about', { waitUntil: 'networkidle' });
      await expect(guestPage.locator('.editorial-lead')).toHaveClass(/text-align-justify/);
      await guestCtx.close();

      const mobileCtx = await browser.newContext({ viewport: { width: 375, height: 812 } });
      const mobilePage = await mobileCtx.newPage();
      await mobilePage.goto('/', { waitUntil: 'networkidle' });
      await mobilePage.locator('#skip-intro-btn').click().catch(() => {});
      await expect(mobilePage.locator('#mobile-nav-brand img.site-brand-logo')).toBeVisible();
      await mobileCtx.close();
    } finally {
      // 5. Restore original Site Title, Logo defaults, Full Name, and Alignments
      await adminPage.goto('/admin/settings', { waitUntil: 'load' }).catch(() => {});
      await adminPage.click('#logo-reset-btn').catch(() => {});
      await expect(adminPage.locator('#admin-toast')).toContainText('reset to default', { timeout: 10000 }).catch(() => {});
      await adminPage.fill('#s-title', origSiteTitle).catch(() => {});
      await adminPage.click('#settings-form button[type="submit"]').catch(() => {});
      await expect(adminPage.locator('#admin-toast')).toContainText('Settings updated', { timeout: 10000 }).catch(() => {});

      await adminPage.click('a[href="/admin/profile"]').catch(() => {});
      await expect(adminPage).toHaveURL(/\/admin\/profile$/).catch(() => {});
      await adminPage.fill('#p-full-name', origFullName).catch(() => {});
      await adminPage.locator('.align-toolbar[data-align-toolbar="tagline_align"] .align-reset-btn').click().catch(() => {});
      await adminPage.locator('.align-toolbar[data-align-toolbar="bio_intro_align"] .align-reset-btn').click().catch(() => {});
      await adminPage.click('#profile-form button[type="submit"]').catch(() => {});
      await expect(adminPage.locator('#admin-toast')).toContainText('Profile saved', { timeout: 10000 }).catch(() => {});
      await adminCtx.close();
    }
  });
});
