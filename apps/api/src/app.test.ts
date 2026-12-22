import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApiServer } from './app.js';

let dataDir: string;
let server: Server;
let baseUrl: string;

beforeAll(async () => {
  dataDir = await mkdtemp(join(tmpdir(), 'unimaps-api-'));
  await writeFile(join(dataDir, 'campuses.json'), JSON.stringify([{ id: 'central' }]));
  await mkdir(join(dataDir, 'campuses', 'central'), { recursive: true });
  await writeFile(join(dataDir, 'campuses', 'central', 'places.json'), JSON.stringify([]));

  await new Promise<void>((resolve) => {
    server = createApiServer({ dataDir });
    server.listen(0, '127.0.0.1', resolve);
  });

  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await rm(dataDir, { recursive: true, force: true });
});

describe('UniMaps API', () => {
  it('reports health', async () => {
    const response = await fetch(`${baseUrl}/health`);

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: 'ok' });
  });

  it('serves the campus list', async () => {
    const response = await fetch(`${baseUrl}/api/campuses`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([{ id: 'central' }]);
  });

  it('serves a campus file', async () => {
    const response = await fetch(`${baseUrl}/api/campuses/central/places`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([]);
  });

  it('returns 404 for unknown campuses and paths', async () => {
    expect((await fetch(`${baseUrl}/api/campuses/unknown/geo`)).status).toBe(404);
    expect((await fetch(`${baseUrl}/api/nope`)).status).toBe(404);
  });

  it('does not resolve ids outside the data directory', async () => {
    const response = await fetch(`${baseUrl}/api/campuses/..%2F..%2Fetc/places`);

    expect(response.status).toBe(404);
  });

  it('rejects unsupported methods', async () => {
    const response = await fetch(`${baseUrl}/api/campuses`, { method: 'POST' });

    expect(response.status).toBe(405);
    expect(response.headers.get('allow')).toBe('GET, HEAD, OPTIONS');
  });
});
