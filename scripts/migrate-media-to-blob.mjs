import { createClient } from '@libsql/client';
import { createMediaStore } from '../api/_lib/blob.js';
import { loadLocalEnv } from './_env.mjs';

loadLocalEnv();

export async function migrateMediaToBlob({
  targetUrl = process.env.TURSO_DATABASE_URL,
  targetAuthToken = process.env.TURSO_AUTH_TOKEN,
  env = process.env,
} = {}) {
  if (!targetUrl) throw new Error('TURSO_DATABASE_URL is required.');
  const mediaStore = createMediaStore(env);
  if (!mediaStore) {
    throw new Error('BLOB_READ_WRITE_TOKEN or MOCK_BLOB_DIR is required for media migration.');
  }

  const client = createClient({
    url: targetUrl,
    ...(targetAuthToken ? { authToken: targetAuthToken } : {}),
  });

  try {
    const res = await client.execute(
      `SELECT id, filename, mime_type, is_private, data_base64, blob_url, storage_provider
       FROM media
       WHERE is_private = 0 AND storage_provider = 'db' AND data_base64 != ''
       ORDER BY id ASC`
    );

    const migrated = [];
    for (const row of res.rows || []) {
      const bytes = Buffer.from(String(row.data_base64), 'base64');
      const uploaded = await mediaStore.put(String(row.filename), new Uint8Array(bytes), String(row.mime_type));
      await client.execute({
        sql: `UPDATE media
              SET blob_url = ?, storage_provider = ?, data_base64 = '', updated_at = datetime('now')
              WHERE id = ?`,
        args: [uploaded.url, uploaded.provider, row.id],
      });
      migrated.push({ id: row.id, filename: row.filename, provider: uploaded.provider, url: uploaded.url });
    }

    return migrated;
  } finally {
    client.close();
  }
}

if (process.argv[1]?.endsWith('migrate-media-to-blob.mjs')) {
  const migrated = await migrateMediaToBlob();
  console.log(`Migrated ${migrated.length} public media item(s) to ${migrated[0]?.provider || 'blob store'}.`);
}
