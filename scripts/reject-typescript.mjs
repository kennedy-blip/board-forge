import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const forbidden = /\.(?:ts|tsx|mts|cts|d\.ts)$/i;
const configForbidden = /^tsconfig.*\.json$/i;
const hits = [];
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (['.git', 'node_modules', 'dist', 'target'].includes(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await walk(path);
    else if (forbidden.test(entry.name) || configForbidden.test(entry.name)) hits.push(path);
  }
}
await walk('.');
for (const path of ['index.html']) {
  try {
    const content = await readFile(path, 'utf8');
    if (/lang=["']ts["']/.test(content)) hits.push(path + ' (TypeScript script attribute)');
  } catch {}
}
if (hits.length) {
  console.error('TypeScript artifacts are forbidden:', hits.join(', '));
  process.exit(1);
}
console.log('TypeScript audit passed: 0 forbidden files.');
