import { createClient } from '@libsql/client';

/**
 * Wraps a @libsql/client instance with the Cloudflare D1 `.prepare().bind().first()/.all()/.run()`
 * interface so all shared SQL queries and handlers run unchanged on Turso/libSQL or local SQLite.
 */
export function createLibsqlD1Adapter({ url, authToken } = {}) {
  if (!url) {
    throw new Error('TURSO_DATABASE_URL is required for libSQL database connection.');
  }
  const client = createClient({
    url,
    ...(authToken ? { authToken } : {}),
  });

  const makeStatement = (sql, params = []) => ({
    _sql: sql,
    _args: params,
    bind(...args) {
      return makeStatement(sql, args);
    },
    async first(colName) {
      const res = await client.execute({ sql, args: params });
      const row = res.rows?.[0] ? { ...res.rows[0] } : null;
      if (!row) return null;
      return colName ? row[colName] : row;
    },
    async all() {
      const res = await client.execute({ sql, args: params });
      const results = (res.rows || []).map((r) => ({ ...r }));
      return { results, success: true, meta: { changes: res.rowsAffected || 0 } };
    },
    async run() {
      const res = await client.execute({ sql, args: params });
      return {
        success: true,
        meta: {
          changes: res.rowsAffected || 0,
          last_row_id: res.lastInsertRowid !== undefined ? Number(res.lastInsertRowid) : 0,
        },
      };
    },
  });

  return {
    _client: client,
    prepare(sql) {
      return makeStatement(sql, []);
    },
    async exec(sql) {
      await client.executeMultiple(sql);
    },
    async batch(statements) {
      // Statements created by prepare().bind() are executed sequentially inside a write transaction
      const tx = await client.transaction('write');
      try {
        const out = [];
        for (const stmt of statements) {
          // Support both raw { sql, args } or our statement wrapper
          const res = await tx.execute({ sql: stmt._sql || stmt.sql, args: stmt._args || stmt.args || [] });
          out.push({
            results: (res.rows || []).map((r) => ({ ...r })),
            success: true,
            meta: {
              changes: res.rowsAffected || 0,
              last_row_id: res.lastInsertRowid !== undefined ? Number(res.lastInsertRowid) : 0,
            },
          });
        }
        await tx.commit();
        return out;
      } catch (err) {
        await tx.rollback();
        throw err;
      }
    },
    close() {
      client.close();
    },
  };
}
