import { createClient } from '@libsql/client';
import { createHash } from 'node:crypto';
import { loadLocalEnv } from './_env.mjs';
import { createMediaStore } from '../api/_lib/blob.js';

loadLocalEnv();

const url = (process.env.TURSO_DATABASE_URL || '').trim();
const authToken = (process.env.TURSO_AUTH_TOKEN || '').trim();

if (!url || !authToken || authToken.startsWith('replace-with-')) {
  console.log('TURSO_CHECK: BLOCKED (missing valid TURSO_DATABASE_URL or TURSO_AUTH_TOKEN in .env)');
  process.exitCode = 2;
} else {
  const client = createClient({ url, authToken });
  try {
    const ping = await client.execute('SELECT 1 AS ok');
    const tablesRes = await client.execute(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    );
    const existingTables = (tablesRes.rows || []).map((r) => r.name);

    // Isolated transaction write/read/cleanup test
    const tx = await client.transaction('write');
    await tx.execute('CREATE TABLE IF NOT EXISTS _verify_probe (id INTEGER PRIMARY KEY, val TEXT NOT NULL)');
    await tx.execute({ sql: 'INSERT INTO _verify_probe (val) VALUES (?)', args: ['probe-ok'] });
    const readBack = await tx.execute('SELECT val FROM _verify_probe LIMIT 1');
    await tx.execute('DROP TABLE _verify_probe');
    await tx.commit();

    console.log('TURSO_CHECK: PASS', {
      ok: ping.rows?.[0]?.ok === 1,
      txReadBack: readBack.rows?.[0]?.val === 'probe-ok',
      existingTableCount: existingTables.length,
      existingTables,
    });
  } catch (err) {
    console.log('TURSO_CHECK: FAIL', err?.message || 'Connection failed');
    process.exitCode = 1;
  } finally {
    client.close();
  }
}

const blobStore = createMediaStore(process.env);
if (!blobStore || blobStore.provider !== 'vercel_blob') {
  console.log('BLOB_CHECK: BLOCKED (missing BLOB_READ_WRITE_TOKEN or VERCEL_OIDC_TOKEN in .env)');
  if (!process.exitCode) process.exitCode = 2;
} else {
  try {
    const payload = new TextEncoder().encode(`ajeesha-private-blob-probe-${Date.now()}`);
    const expectedSha = createHash('sha256').update(payload).digest('hex');

    const uploaded = await blobStore.put('_verify_probe.txt', payload, 'text/plain', { isPrivate: true });
    // Verify unauthenticated direct HTTP access is rejected for private blobs
    const unauthRes = await fetch(uploaded.url);
    const unauthRejected = unauthRes.status === 401 || unauthRes.status === 403;

    // Verify authorized retrieval matches SHA-256 checksum
    const retrieved = await blobStore.get(uploaded.url, { isPrivate: true });
    const actualSha = createHash('sha256').update(retrieved).digest('hex');

    // Clean up temporary probe blob
    await blobStore.del(uploaded.url);

    const passed = uploaded.access === 'private' && unauthRejected && actualSha === expectedSha;
    console.log(passed ? 'BLOB_CHECK: PASS' : 'BLOB_CHECK: FAIL', {
      access: uploaded.access,
      unauthStatus: unauthRes.status,
      unauthRejected,
      checksumMatch: actualSha === expectedSha,
    });
    if (!passed) process.exitCode = 1;
  } catch (err) {
    console.log('BLOB_CHECK: FAIL', err?.message || 'Blob verification failed');
    process.exitCode = 1;
  }
}
