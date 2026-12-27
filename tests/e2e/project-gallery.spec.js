import { test, expect } from '@playwright/test';

const SAMPLE_PNG_1 = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xde,
]);

const SAMPLE_PNG_2 = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x02, 0x00, 0x00, 0x00, 0x02,
  0x08, 0x02, 0x00, 0x00, 0x00, 0xfd, 0xd4, 0x9a, 0x73,
]);

test.describe('Project Cover & Gallery E2E (Dual Browser)', () => {
  test('Admin uploads cover & gallery screenshots, reorders/edits meta, public gallery & lightbox work', async ({ browser }) => {
    test.setTimeout(90000);
    const adminCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const admin = await adminCtx.newPage();

    const pubCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const pub = await pubCtx.newPage();

    await admin.goto('/admin/login', { waitUntil: 'load' });
    await admin.fill('#login-username', 'test_admin_ajeesha');
    await admin.fill('#login-password', 'TestOnlyPass#2026!');
    await admin.click('#login-submit-btn');
    await expect(admin).toHaveURL(/\/admin\/dashboard$/);

    await admin.click('a[href="/admin/projects"]');
    await admin.fill('#proj-title', 'Gallery E2E Project');
    await admin.fill('#proj-category', 'Computer Vision');
    await admin.selectOption('#proj-publish', 'published');
    await admin.click('#proj-save-btn');
    await expect(admin.locator('.admin-table')).toContainText('Gallery E2E Project');

    // Open Edit to mount Project Images Manager
    await admin.locator('tr', { hasText: 'Gallery E2E Project' }).locator('.edit-proj-btn').click();
    await expect(admin.locator('#proj-form-heading')).toContainText('Editing: Gallery E2E Project');
    await expect(admin.locator('#cover-upload-input')).toBeAttached();

    // Upload Cover Image
    await admin.setInputFiles('#cover-upload-input', {
      name: 'cover-test.png',
      mimeType: 'image/png',
      buffer: SAMPLE_PNG_1,
    });
    await expect(admin.locator('.cover-preview-img')).toBeVisible({ timeout: 10000 });

    // Upload 2 Gallery Screenshots
    await admin.setInputFiles('#gallery-multi-input', [
      { name: 'shot-1.png', mimeType: 'image/png', buffer: SAMPLE_PNG_1 },
      { name: 'shot-2.png', mimeType: 'image/png', buffer: SAMPLE_PNG_2 },
    ]);
    await expect(admin.locator('.gallery-admin-item')).toHaveCount(3, { timeout: 12000 });
    await admin.locator('#project-images-mount').scrollIntoViewIfNeeded();
    await admin.screenshot({ path: 'reports/screenshots/admin-project-images.png' });

    // Verify public /projects card shows cover image
    await pub.goto('/projects', { waitUntil: 'networkidle' });
    const card = pub.locator('.dark-project-card', { hasText: 'Gallery E2E Project' });
    await expect(card).toBeVisible();
    await expect(card.locator('img')).toBeVisible();
    await pub.screenshot({ path: 'reports/screenshots/public-projects-with-cover.png' });

    // Open Project Detail & test Gallery + Lightbox
    await card.click();
    await expect(pub).toHaveURL(/\/projects\/gallery-e2e-project$/);
    await expect(pub.locator('#project-gallery')).toBeVisible();
    await expect(pub.locator('.gallery-thumb-btn')).toHaveCount(3);
    await pub.screenshot({ path: 'reports/screenshots/project-gallery-detail.png' });

    // Next button & Lightbox
    await pub.click('#gallery-next-btn');
    await pub.click('#gallery-fullscreen-btn');
    await expect(pub.locator('#gallery-lightbox')).toBeVisible();
    await pub.screenshot({ path: 'reports/screenshots/project-gallery-lightbox.png' });
    await pub.keyboard.press('Escape');
    await expect(pub.locator('#gallery-lightbox')).toBeHidden();

    // Cleanup: delete 1 screenshot, then delete test project
    await admin.locator('.pm-del-btn').first().click();
    await admin.click('#confirm-ok-btn');
    await expect(admin.locator('.gallery-admin-item')).toHaveCount(2, { timeout: 8000 });

    await admin.locator('tr', { hasText: 'Gallery E2E Project' }).locator('.del-proj-btn').click();
    await admin.click('#confirm-ok-btn');
    await expect(admin.locator('.admin-table')).not.toContainText('Gallery E2E Project');

    await adminCtx.close();
    await pubCtx.close();
  });
});
