import { spawn, execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { mkdirSync, rmSync } from 'node:fs';
import { migrateD1ToTurso } from './migrate-d1-to-turso.mjs';
import { migrateMediaToBlob } from './migrate-media-to-blob.mjs';

const PORT = 3005;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const dbFile = '.tmp/vercel-e2e.db';
const mockBlobDir = '.tmp/vercel-e2e-blob';

rmSync(dbFile, { force: true });
rmSync(mockBlobDir, { recursive: true, force: true });
mkdirSync(mockBlobDir, { recursive: true });

const env = {
  ...process.env,
  PORT: String(PORT),
  E2E_BASE_URL: BASE_URL,
  TURSO_DATABASE_URL: `file:${dbFile}`,
  MOCK_BLOB_DIR: mockBlobDir,
};

await migrateD1ToTurso({ targetUrl: env.TURSO_DATABASE_URL });
await migrateMediaToBlob({ targetUrl: env.TURSO_DATABASE_URL, env });

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Vercel local server did not become ready.');
}

const server = spawn(process.execPath, [join(process.cwd(), 'scripts', 'dev-vercel.mjs')], {
  env,
  stdio: 'ignore',
});

let exitCode = 0;
try {
  await waitForServer(BASE_URL);
  const extraArgs = process.argv.slice(2);
  execFileSync(
    process.execPath,
    [
      join(process.cwd(), 'node_modules', '@playwright', 'test', 'cli.js'),
      'test',
      '--project=chrome',
      '--reporter=list',
      ...extraArgs,
    ],
    { stdio: 'inherit', env }
  );
} catch (err) {
  exitCode = typeof err?.status === 'number' ? err.status : 1;
} finally {
  server.kill('SIGKILL');
  process.exit(exitCode);
}
