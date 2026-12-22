import { createServer, type Server, type ServerResponse } from 'node:http';
import { DataInvalidError, DataNotFoundError, readCampuses, readCampusFile } from './data.js';

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, HEAD, OPTIONS',
  'access-control-allow-headers': 'content-type',
};

const CAMPUS_FILE_ROUTE = /^\/api\/campuses\/([A-Za-z0-9_-]+)\/(places|geo)$/;

export interface ApiServerOptions {
  dataDir: string;
}

/**
 * Read-only server for the campus dataset. It exposes exactly the files the
 * static web build reads from `/data/`, so both surfaces stay in sync.
 */
export function createApiServer(options: ApiServerOptions): Server {
  return createServer((request, response) => {
    handleRequest(request.method ?? 'GET', request.url ?? '/', options.dataDir, response).catch((error: unknown) => {
      console.error('Unhandled API error:', error);
      if (!response.headersSent) {
        sendJson(response, 500, { error: 'Internal server error' });
      } else {
        response.destroy();
      }
    });
  });
}

async function handleRequest(method: string, url: string, dataDir: string, response: ServerResponse): Promise<void> {
  if (method === 'OPTIONS') {
    response.writeHead(204, CORS_HEADERS);
    response.end();
    return;
  }

  if (method !== 'GET' && method !== 'HEAD') {
    sendJson(response, 405, { error: 'Method not allowed' }, { allow: 'GET, HEAD, OPTIONS' }, method === 'HEAD');
    return;
  }

  let pathname: string;
  try {
    pathname = new URL(url, 'http://localhost').pathname;
  } catch {
    sendJson(response, 400, { error: 'Malformed request URL' }, undefined, method === 'HEAD');
    return;
  }

  const headOnly = method === 'HEAD';

  try {
    if (pathname === '/health') {
      sendJson(response, 200, { status: 'ok', uptime: Math.round(process.uptime()) }, undefined, headOnly);
      return;
    }

    if (pathname === '/api/campuses') {
      sendJson(response, 200, await readCampuses(dataDir), undefined, headOnly);
      return;
    }

    const match = CAMPUS_FILE_ROUTE.exec(pathname);
    if (match?.[1] && match[2]) {
      const [, campusId, file] = match;
      const data = await readCampusFile(dataDir, campusId, file === 'geo' ? 'geo' : 'places');
      sendJson(response, 200, data, undefined, headOnly);
      return;
    }

    sendJson(response, 404, { error: 'Not found' }, undefined, headOnly);
  } catch (error) {
    if (error instanceof DataNotFoundError) {
      sendJson(response, 404, { error: error.message }, undefined, headOnly);
      return;
    }
    if (error instanceof DataInvalidError) {
      sendJson(response, 500, { error: error.message }, undefined, headOnly);
      return;
    }
    throw error;
  }
}

function sendJson(
  response: ServerResponse,
  status: number,
  body: unknown,
  extraHeaders?: Record<string, string>,
  headOnly = false,
): void {
  const payload = JSON.stringify(body);

  response.writeHead(status, {
    ...CORS_HEADERS,
    ...extraHeaders,
    'content-type': 'application/json; charset=utf-8',
    'content-length': String(Buffer.byteLength(payload)),
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  response.end(headOnly ? undefined : payload);
}
