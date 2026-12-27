import { put as vercelPut, get as vercelGet, del as vercelDel } from '@vercel/blob';
import { mkdirSync, readFileSync, unlinkSync, writeFileSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';

/**
 * Storage adapter for Vercel Blob (token or linked-project OIDC) and local mock Blob directory.
 * Private files (is_private = 1) are never exposed via public Blob URLs.
 */
export function createMediaStore(env = {}) {
  const token = (env.BLOB_READ_WRITE_TOKEN || '').trim();
  const oidcToken = (env.VERCEL_OIDC_TOKEN || '').trim();
  const storeId = (env.BLOB_STORE_ID || '').trim();
  const mockDir = (env.MOCK_BLOB_DIR || '').trim();

  if (token || oidcToken) {
    const authOpts = {
      ...(token ? { token } : {}),
      ...(!token && oidcToken ? { oidcToken } : {}),
      ...(storeId ? { storeId } : {}),
    };
    const defaultAccess = (env.VERCEL_BLOB_ACCESS || 'public').trim().toLowerCase() === 'private' ? 'private' : 'public';

    return {
      provider: 'vercel_blob',
      async put(filename, bytes, mimeType, { isPrivate = false } = {}) {
        const safeName = basename(filename);
        const access = isPrivate ? 'private' : defaultAccess;
        const blob = await vercelPut(`portfolio/${safeName}`, Buffer.from(bytes), {
          access,
          contentType: mimeType,
          addRandomSuffix: true,
          ...authOpts,
        });
        return { url: blob.url, provider: 'vercel_blob', access };
      },
      async get(url, { isPrivate = false } = {}) {
        const access = isPrivate ? 'private' : defaultAccess;
        const result = await vercelGet(url, {
          access,
          useCache: !isPrivate,
          ...authOpts,
        });
        if (!result || !result.stream) {
          throw new Error('Blob not found');
        }
        const res = new Response(result.stream);
        return new Uint8Array(await res.arrayBuffer());
      },
      async del(url) {
        if (!url) return;
        await vercelDel(url, authOpts).catch(() => {});
      },
    };
  }

  if (mockDir) {
    mkdirSync(mockDir, { recursive: true });
    return {
      provider: 'mock_blob',
      async put(filename, bytes) {
        const safeName = `${Date.now()}-${basename(filename)}`;
        const fullPath = join(mockDir, safeName);
        writeFileSync(fullPath, Buffer.from(bytes));
        return { url: `mock-blob://${safeName}`, provider: 'mock_blob', access: 'public' };
      },
      async get(url) {
        const name = basename(String(url).replace('mock-blob://', ''));
        const fullPath = join(mockDir, name);
        if (!existsSync(fullPath)) throw new Error('Mock blob not found');
        return new Uint8Array(readFileSync(fullPath));
      },
      async del(url) {
        if (!url) return;
        const name = basename(String(url).replace('mock-blob://', ''));
        const fullPath = join(mockDir, name);
        if (existsSync(fullPath)) unlinkSync(fullPath);
      },
    };
  }

  return null;
}
