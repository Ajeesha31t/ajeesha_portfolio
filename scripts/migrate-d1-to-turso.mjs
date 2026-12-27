import { createClient } from '@libsql/client';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { loadLocalEnv } from './_env.mjs';

loadLocalEnv();

const TABLES_IN_ORDER = [
  'admin_users',
  'media',
  'profile',
  'projects',
  'project_technologies',
  'project_metrics',
  'project_media',
  'skill_categories',
  'skills',
  'education',
  'experience',
  'research',
  'certifications',
  'achievements',
  'resume',
  'social_links',
  'contact_messages',
  'site_settings',
  'audit_log',
];

export function findLocalD1Sqlite() {
  const dir = join(process.cwd(), '.wrangler', 'state', 'v3', 'd1', 'miniflare-D1DatabaseObject');
  const files = readdirSync(dir)
    .filter((f) => f.endsWith('.sqlite') && f !== 'metadata.sqlite')
    .map((f) => ({ path: join(dir, f), size: statSync(join(dir, f)).size }))
    .sort((a, b) => b.size - a.size);
  if (!files.length) throw new Error('No local D1 SQLite database found in .wrangler/state.');
  return files[0].path;
}

function stableRowHash(rows) {
  const hash = createHash('sha256');
  for (const row of rows) {
    const ordered = {};
    for (const k of Object.keys(row).sort()) {
      ordered[k] = row[k];
    }
    hash.update(JSON.stringify(ordered));
  }
  return hash.digest('hex');
}

export async function migrateD1ToTurso({
  sourceSqlitePath = findLocalD1Sqlite(),
  targetUrl = process.env.TURSO_DATABASE_URL,
  targetAuthToken = process.env.TURSO_AUTH_TOKEN,
} = {}) {
  if (!targetUrl) {
    throw new Error('TURSO_DATABASE_URL is required.');
  }

  const src = createClient({ url: `file:${sourceSqlitePath}` });
  const dst = createClient({
    url: targetUrl,
    ...(targetAuthToken ? { authToken: targetAuthToken } : {}),
  });

  try {
    // 1. Apply migrations 0001..0005 idempotently (skip already-applied)
    await dst.execute(`
      CREATE TABLE IF NOT EXISTS _app_migrations (
        name TEXT PRIMARY KEY,
        applied_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);

    const migDir = join(process.cwd(), 'migrations');
    const migFiles = readdirSync(migDir)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    for (const file of migFiles) {
      if (file === '0002_seed_initial_data.sql') {
        // Source D1 already contains seeded and client-edited records; skip seed to preserve exact timestamps & edits
        await dst.execute({
          sql: 'INSERT OR IGNORE INTO _app_migrations (name) VALUES (?)',
          args: [file],
        });
        continue;
      }
      const exists = await dst.execute({
        sql: 'SELECT 1 FROM _app_migrations WHERE name = ?',
        args: [file],
      });
      if (exists.rows.length > 0) continue;

      const sql = readFileSync(join(migDir, file), 'utf8');
      await dst.executeMultiple(sql);
      await dst.execute({
        sql: 'INSERT INTO _app_migrations (name) VALUES (?)',
        args: [file],
      });
    }

    // 2. Copy all tables in FK order using INSERT OR IGNORE to prevent duplicates
    const verification = [];
    for (const table of TABLES_IN_ORDER) {
      const srcRes = await src.execute(`SELECT * FROM ${table} ORDER BY 1 ASC`);
      const rows = srcRes.rows || [];
      if (rows.length > 0) {
        const cols = Object.keys(rows[0]);
        const placeholders = cols.map(() => '?').join(', ');
        const colList = cols.map((c) => `"${c}"`).join(', ');
        const sql = `INSERT OR IGNORE INTO ${table} (${colList}) VALUES (${placeholders})`;

        for (const row of rows) {
          await dst.execute({
            sql,
            args: cols.map((c) => row[c] ?? null),
          });
        }
      }

      const dstRes = await dst.execute(`SELECT * FROM ${table} ORDER BY 1 ASC`);
      const srcHash = stableRowHash(rows);
      const dstHash = stableRowHash(dstRes.rows || []);
      verification.push({
        table,
        sourceCount: rows.length,
        targetCount: (dstRes.rows || []).length,
        checksumMatch: srcHash === dstHash,
        checksum: dstHash.slice(0, 12),
      });
    }

    // 3. Sync sqlite_sequence for AUTOINCREMENT tables
    const seqRes = await src.execute('SELECT name, seq FROM sqlite_sequence');
    for (const row of seqRes.rows || []) {
      await dst.execute({
        sql: 'INSERT OR REPLACE INTO sqlite_sequence (name, seq) VALUES (?, ?)',
        args: [row.name, row.seq],
      });
    }

    return verification;
  } finally {
    src.close();
    dst.close();
  }
}

if (process.argv[1]?.endsWith('migrate-d1-to-turso.mjs')) {
  const results = await migrateD1ToTurso();
  console.table(results);
  const failed = results.filter((r) => !r.checksumMatch || r.sourceCount !== r.targetCount);
  if (failed.length > 0) {
    console.error('Migration checksum/count mismatch:', failed);
    process.exit(1);
  }
  console.log('D1 -> Turso/libSQL migration verified with 100% count & SHA-256 checksum parity.');
}
