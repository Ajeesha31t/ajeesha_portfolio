import { test, expect } from '@playwright/test';

const SAMPLE_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

test.describe('Profile Photo Crop, Zoom, Preview & Live Sync E2E', () => {
  test('Admin uploads, zooms, positions, previews, saves portrait -> public updates live & persists', async ({ browser }) => {
    test.setTimeout(60000);
    const adminCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const admin = await adminCtx.newPage();
    const pubCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const pub = await pubCtx.newPage();

    await admin.goto('/admin/login', { waitUntil: 'load' });
    await admin.fill('#login-username', 'test_admin_ajeesha');
    await admin.fill('#login-password', 'TestOnlyPass#2026!');
    await admin.click('#login-submit-btn');
    await expect(admin).toHaveURL(/\/admin\/dashboard$/);

    await pub.goto('/', { waitUntil: 'networkidle' });
    await pub.locator('#skip-intro-btn').click().catch(() => {});

    await admin.click('a[href="/admin/profile"]');
    await expect(admin.locator('#profile-photo-file')).toBeVisible();

    await admin.setInputFiles('#profile-photo-file', {
      name: 'portrait-crop-test.png',
      mimeType: 'image/png',
      buffer: SAMPLE_PNG,
    });
    await expect(admin.locator('#photo-apply-upload-btn')).toBeEnabled();

    // Adjust zoom & position sliders
    await admin.locator('#photo-zoom').fill('1.4');
    await admin.locator('#photo-zoom').dispatchEvent('input');
    await expect(admin.locator('#photo-zoom-val')).toHaveText('1.40');

    await admin.locator('#photo-pos-x').fill('42');
    await admin.locator('#photo-pos-x').dispatchEvent('input');
    await expect(admin.locator('#photo-x-val')).toHaveText('42');

    await admin.screenshot({ path: 'reports/screenshots/admin-profile-photo-editor.png' });

    // Apply & Upload cropped WebP, then Save Profile
    await admin.click('#photo-apply-upload-btn');
    await expect(admin.locator('#admin-toast')).toContainText('Cropped portrait uploaded', { timeout: 10000 });
    const newMediaId = await admin.locator('#p-portrait').inputValue();
    expect(Number(newMediaId)).toBeGreaterThan(0);

    await admin.click('#profile-form button[type="submit"]');
    await expect(admin.locator('#admin-toast')).toContainText('Profile saved');

    // Verify Browser B updates live without reload, and persists after reload
    await expect(pub.locator('.hero-portrait')).toHaveAttribute('src', `/api/media/${newMediaId}`, { timeout: 8000 });
    await pub.reload({ waitUntil: 'networkidle' });
    await expect(pub.locator('.hero-portrait')).toHaveAttribute('src', `/api/media/${newMediaId}`);

    // Restore default portrait & delete test media
    await admin.click('#photo-reset-default-btn');
    await admin.click('#profile-form button[type="submit"]');
    await expect(pub.locator('.hero-portrait')).toHaveAttribute('src', /ajeesha-portrait\.webp/, { timeout: 8000 });

    await admin.click('a[href="/admin/media"]');
    await admin.locator('tr', { hasText: `#${newMediaId}` }).locator('.del-media-btn').click();
    await admin.click('#confirm-ok-btn');

    await adminCtx.close();
    await pubCtx.close();
  });
});
