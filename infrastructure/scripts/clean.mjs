#!/usr/bin/env node
/**
 * Remove build artifacts, caches and installed dependencies.
 * Cross-platform replacement for `rm -rf`.
 */
import { rm } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const targets = [
  'node_modules',
  'apps/app/node_modules',
  'apps/app/dist',
  'apps/app/coverage',
  'apps/app/node_modules/.vite',
  'packages/shared/node_modules',
  'packages/shared/coverage',
  'packages/eslint-config/node_modules',
  'packages/typescript-config/node_modules',
];

for (const target of targets) {
  const absolute = join(root, target);
  await rm(absolute, { recursive: true, force: true });
  console.log(`removed ${target}`);
}
