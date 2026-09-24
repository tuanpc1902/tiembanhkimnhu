import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8')) as { scripts: Record<string, string> };

describe('dev server port', () => {
  it('does not use the very common port 3000', () => {
    // Browser caches and service workers are stored per origin (host + port). Chunk URLs of `next dev` depend only on the
    // file path (e.g. /_next/static/chunks/src_app_globals_*.css), so any other Next project ever served on
    // localhost:3000 can leave stale assets behind that shadow this project's. An unusual port keeps the origin clean.
    const port = /-p\s+(\d+)/.exec(pkg.scripts.dev)?.[1];
    expect(port, 'npm run dev must pass an explicit -p <port>').toBeDefined();
    expect(Number(port)).not.toBe(3000);
    expect([3001, 4200, 4321, 5000, 5173, 8000, 8080]).not.toContain(Number(port));
  });
});
