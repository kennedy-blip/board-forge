import { access, readdir } from 'node:fs/promises';
await access('dist/index.html');
const files = await readdir('dist/assets');
if (!files.length) throw new Error('Production bundle contains no assets.');
console.log('Bundle check passed:', files.length, 'asset files.');
