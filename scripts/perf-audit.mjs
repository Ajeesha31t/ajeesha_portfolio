import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const wranglerBin = join(process.cwd(), 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const env = {
  ...process.env,
  XDG_CONFIG_HOME: join(process.cwd(), '.wrangler', 'config'),
};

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
  throw new Error('Server did not become ready.');
}

const server = spawn(
  process.execPath,
  [wranglerBin, 'pages', 'dev', 'public', '--local', '--persist-to=.wrangler/state', '--port', '8789'],
  { env, stdio: 'pipe' }
);

try {
  await waitForServer('http://127.0.0.1:8789');
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const metrics = {};
  for (const route of ['/', '/projects', '/skills', '/contact']) {
    await page.goto(`http://127.0.0.1:8789${route}`, { waitUntil: 'networkidle' });
    const perf = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0];
      const paint = performance.getEntriesByType('paint');
      const fcp = paint.find((p) => p.name === 'first-contentful-paint');
      const resources = performance.getEntriesByType('resource');
      const totalBytes = resources.reduce((sum, r) => sum + (r.transferSize || 0), 0);
      return {
        ttfbMs: nav ? Math.round(nav.responseStart - nav.requestStart) : null,
        domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
        loadMs: nav ? Math.round(nav.loadEventEnd) : null,
        fcpMs: fcp ? Math.round(fcp.startTime) : null,
        resourceCount: resources.length,
        totalTransferKB: Math.round((totalBytes / 1024) * 10) / 10,
      };
    });
    metrics[route] = perf;
  }

  await browser.close();
  writeFileSync(
    'reports/lighthouse/performance-metrics.json',
    JSON.stringify({ measuredAt: new Date().toISOString(), metrics }, null, 2)
  );
  console.log('Performance metrics saved:', JSON.stringify(metrics, null, 2));
} finally {
  server.kill('SIGKILL');
  process.exit(0);
}
