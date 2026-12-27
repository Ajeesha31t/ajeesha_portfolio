import { createClient } from '@libsql/client';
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
    console.log('TURSO_CHECK: PASS', { ok: ping.rows?.[0]?.ok === 1 });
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
  console.log('BLOB_CHECK: CONFIGURED (provider=vercel_blob)');
}
