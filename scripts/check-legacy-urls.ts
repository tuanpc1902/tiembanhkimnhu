import fs from 'node:fs';
import { legacyRedirect } from '../src/lib/redirects';

const file = process.argv[2] ?? 'import/legacy-urls.txt';
const paths = fs
  .readFileSync(file, 'utf8')
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter(Boolean)
  .map((u) => new URL(u, 'https://tiembanhkimnhu.com').pathname);
const uncovered = [...new Set(paths)].filter((p) => p !== '/' && legacyRedirect(p) === null);
console.log(`${paths.length} URLs, ${uncovered.length} not covered by a redirect rule:`);
for (const p of uncovered) console.log('  ' + p);
