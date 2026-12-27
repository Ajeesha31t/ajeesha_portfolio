import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Loads key=value pairs from local ignored env files (.env, .env.local) into process.env
 * without overwriting already-set environment variables and without printing any values.
 */
export function loadLocalEnv() {
  for (const filename of ['.env', '.env.local']) {
    const filePath = join(process.cwd(), filename);
    if (!existsSync(filePath)) continue;
    const lines = readFileSync(filePath, 'utf8').split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!(key in process.env)) {
        process.env[key] = val;
      }
    }
  }
}
