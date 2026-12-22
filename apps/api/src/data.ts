import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

/** Only plain ids are accepted, so a campus id can never escape its directory. */
export const CAMPUS_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

export type CampusFile = 'geo' | 'places';

export class DataNotFoundError extends Error {
  constructor(publicPath: string) {
    super(`No campus data found at ${publicPath}`);
    this.name = 'DataNotFoundError';
  }
}

export class DataInvalidError extends Error {
  constructor(publicPath: string) {
    super(`Campus data at ${publicPath} is not valid JSON`);
    this.name = 'DataInvalidError';
  }
}

export function readCampuses(dataDir: string): Promise<unknown> {
  return readJson(join(dataDir, 'campuses.json'), '/data/campuses.json');
}

export function readCampusFile(dataDir: string, campusId: string, file: CampusFile): Promise<unknown> {
  if (!CAMPUS_ID_PATTERN.test(campusId)) {
    throw new DataNotFoundError(`/data/campuses/${campusId}/${file}.json`);
  }

  return readJson(join(dataDir, 'campuses', campusId, `${file}.json`), `/data/campuses/${campusId}/${file}.json`);
}

async function readJson(absolutePath: string, publicPath: string): Promise<unknown> {
  let raw: string;

  try {
    raw = await readFile(absolutePath, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new DataNotFoundError(publicPath);
    }
    throw new DataInvalidError(publicPath);
  }

  try {
    return JSON.parse(raw) as unknown;
  } catch {
    throw new DataInvalidError(publicPath);
  }
}
