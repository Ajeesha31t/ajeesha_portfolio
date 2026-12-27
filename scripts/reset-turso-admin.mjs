import { createClient } from '@libsql/client';
import { createInterface } from 'node:readline';
import { loadLocalEnv } from './_env.mjs';
import { generateTokenHex, hashPassword } from '../functions/lib/crypto.js';

loadLocalEnv();

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i].startsWith('--')) {
      const key = argv[i].slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        out[key] = next;
        i += 1;
      } else {
        out[key] = 'true';
      }
    }
  }
  return out;
}

function promptHidden(question) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const onData = (char) => {
      const str = char.toString('utf8');
      if (str === '\r' || str === '\n' || str === '\u0004') {
        process.stdin.removeListener('data', onData);
      } else {
        process.stdout.clearLine?.(0);
        process.stdout.cursorTo?.(0);
        process.stdout.write(question);
      }
    };
    if (process.stdin.isTTY) {
      process.stdin.on('data', onData);
    }
    rl.question(question, (answer) => {
      rl.close();
      if (process.stdin.isTTY) process.stdout.write('\n');
      resolve(answer);
    });
  });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const username = (args.username || 'ajeesha').trim();
  const email = (args.email || 'ajeesha.a31t@gmail.com').trim();

  const url = (process.env.TURSO_DATABASE_URL || '').trim();
  const authToken = (process.env.TURSO_AUTH_TOKEN || '').trim();
  if (!url || !authToken) {
    console.error('TURSO_DATABASE_URL and TURSO_AUTH_TOKEN must be set in .env');
    process.exit(1);
  }

  let password = process.env.NEW_ADMIN_PASSWORD || '';
  if (!password) {
    password = await promptHidden(`Enter new strong password for "${username}" (min 10 chars): `);
    const confirm = await promptHidden('Confirm new password: ');
    if (password !== confirm) {
      console.error('Passwords do not match.');
      process.exit(1);
    }
  }

  if (password.length < 10) {
    console.error('Password must be at least 10 characters long.');
    process.exit(1);
  }

  const salt = generateTokenHex(16);
  const passwordHash = await hashPassword(password, salt);

  const client = createClient({ url, authToken });
  try {
    const existing = await client.execute({
      sql: 'SELECT id, username FROM admin_users WHERE username = ? LIMIT 1',
      args: [username],
    });

    if (existing.rows.length > 0) {
      await client.execute({
        sql: `UPDATE admin_users
              SET password_hash = ?, salt = ?, is_active = 1, updated_at = datetime('now')
              WHERE username = ?`,
        args: [passwordHash, salt, username],
      });
    } else {
      await client.execute({
        sql: `INSERT INTO admin_users (username, email, password_hash, salt, role, is_active)
              VALUES (?, ?, ?, ?, 'owner', 1)`,
        args: [username, email, passwordHash, salt],
      });
    }

    // Invalidate all previous admin sessions and clear stale rate-limit buckets
    await client.execute('DELETE FROM admin_sessions');
    await client.execute('DELETE FROM rate_limits');

    console.log(`Password updated for "${username}" in Turso production DB. All previous admin sessions invalidated.`);
  } finally {
    client.close();
  }
}

main().catch((err) => {
  console.error(err?.message || err);
  process.exit(1);
});
