#!/usr/bin/env node
/**
 * Fail the build when the initial JavaScript payload exceeds its budget.
 *
 * The lazy heatmap chunk is excluded: it is only fetched when the user enables
 * the heatmap layer. Everything else in `dist/assets/*.js` loads on first visit.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const assetsDir = join(root, 'apps/app/dist/assets');
const BUDGET_KB = Number(process.env.BUNDLE_BUDGET_KB ?? 200);
const LAZY_PATTERN = /^leaflet-heat/;

let files;
try {
  files = readdirSync(assetsDir).filter((file) => file.endsWith('.js'));
} catch {
  console.error(`No build found at ${assetsDir}. Run \`pnpm build\` first.`);
  process.exit(1);
}

const rows = files
  .filter((file) => !LAZY_PATTERN.test(file))
  .map((file) => {
    const bytes = readFileSync(join(assetsDir, file));
    return { file, raw: bytes.length, gzip: gzipSync(bytes).length };
  })
  .sort((a, b) => b.gzip - a.gzip);

const totalGzip = rows.reduce((sum, row) => sum + row.gzip, 0);
const totalKb = totalGzip / 1024;

for (const row of rows) {
  console.log(
    `${row.file.padEnd(36)} ${(row.raw / 1024).toFixed(1).padStart(8)} KB raw  ` +
      `${(row.gzip / 1024).toFixed(1).padStart(7)} KB gzip`,
  );
}

console.log(`\nInitial JS: ${totalKb.toFixed(1)} KB gzip (budget ${BUDGET_KB} KB)`);

if (totalKb > BUDGET_KB) {
  console.error(
    `\nBundle budget exceeded by ${(totalKb - BUDGET_KB).toFixed(1)} KB. ` +
      'Split code, remove a dependency, or raise BUNDLE_BUDGET_KB deliberately.',
  );
  process.exit(1);
}
