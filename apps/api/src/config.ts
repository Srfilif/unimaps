import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Default dataset location: the same files the static web build serves from
 * `/data/`. Resolved relative to this file so it works from both `src/` (tsx)
 * and `dist/` (compiled output).
 */
export const DEFAULT_DATA_DIR = fileURLToPath(new URL('../../../apps/app/public/data/', import.meta.url));

export interface ApiConfig {
  dataDir: string;
  host: string;
  port: number;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ApiConfig {
  const rawPort = env.API_PORT ?? '5174';
  const port = Number.parseInt(rawPort, 10);

  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`API_PORT must be an integer between 0 and 65535, received "${rawPort}".`);
  }

  return {
    dataDir: env.UNIMAPS_DATA_DIR ? resolve(env.UNIMAPS_DATA_DIR) : DEFAULT_DATA_DIR,
    host: env.API_HOST ?? '127.0.0.1',
    port,
  };
}
