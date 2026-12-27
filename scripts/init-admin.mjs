import { webcrypto } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { writeFileSync, unlinkSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import readline from 'node:readline';

const crypto = webcrypto;
const encoder = new TextEncoder();

function toHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function hashPassword(password, saltHex) {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const saltBytes = new Uint8Array(saltHex.match(/.{2}/g).map((b) => parseInt(b, 16)));
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return toHex(new Uint8Array(derived));
}

function getArg(flag, fallback = '') {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1]) return process.argv[idx + 1];
  return fallback;
}

async function promptHidden(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (ans) => {
      rl.close();
      resolve(ans.trim());
    });
  });
}

async function main() {
  const isRemote = process.argv.includes('--remote');
  const username = getArg('--username', 'ajeesha');
  const email = getArg('--email', 'ajeesha.a31t@gmail.com');
  let password = getArg('--password', process.env.ADMIN_INIT_PASSWORD || '');

  if (!password) {
    password = await promptHidden('Enter initial admin password (min 10 chars): ');
  }
  if (!password || password.length < 10) {
    console.error('Error: Password must be at least 10 characters.');
    process.exit(1);
  }

  const saltBytes = new Uint8Array(16);
  crypto.getRandomValues(saltBytes);
  const saltHex = toHex(saltBytes);
  const hashHex = await hashPassword(password, saltHex);

  const esc = (s) => String(s).replace(/'/g, "''");
  const sql = `
INSERT INTO admin_users (username, email, password_hash, salt, role, is_active)
VALUES ('${esc(username)}', '${esc(email)}', '${esc(hashHex)}', '${esc(saltHex)}', 'owner', 1)
ON CONFLICT(username) DO UPDATE SET
  email = excluded.email,
  password_hash = excluded.password_hash,
  salt = excluded.salt,
  is_active = 1,
  updated_at = datetime('now');
`;

  mkdirSync('.wrangler/tmp', { recursive: true });
  const tmpSql = join('.wrangler', 'tmp', `init-admin-${Date.now()}.sql`);
  writeFileSync(tmpSql, sql, 'utf8');

  try {
    const wranglerBin = join(process.cwd(), 'node_modules', 'wrangler', 'bin', 'wrangler.js');
    const args = [wranglerBin, 'd1', 'execute', 'DB', isRemote ? '--remote' : '--local'];
    if (!isRemote) args.push('--persist-to=.wrangler/state');
    args.push('--file', tmpSql);

    execFileSync(process.execPath, args, {
      stdio: 'inherit',
      env: { ...process.env, XDG_CONFIG_HOME: join(process.cwd(), '.wrangler', 'config') },
    });
    console.log(`Admin user "${username}" initialized successfully.`);
  } finally {
    try {
      unlinkSync(tmpSql);
    } catch {
      // ignore cleanup error
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
