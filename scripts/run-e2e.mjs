import { spawn, execFileSync } from 'node:child_process';
import { join } from 'node:path';

const PORT = 8795;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const wranglerBin = join(process.cwd(), 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const env = {
  ...process.env,
  E2E_BASE_URL: BASE_URL,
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
  [wranglerBin, 'pages', 'dev', 'public', '--local', '--persist-to=.wrangler/state', '--port', String(PORT)],
  { env, stdio: 'ignore' }
);

let exitCode = 0;
try {
  await waitForServer(BASE_URL);
  const extraArgs = process.argv.slice(2);
  execFileSync(
    process.execPath,
    [join(process.cwd(), 'node_modules', '@playwright', 'test', 'cli.js'), 'test', '--project=chrome', '--reporter=list', ...extraArgs],
    { stdio: 'inherit', env }
  );
} catch (err) {
  exitCode = typeof err?.status === 'number' ? err.status : 1;
} finally {
  server.kill('SIGKILL');
  process.exit(exitCode);
}
