import { access,readdir } from 'node:fs/promises';
await access('dist/index.html');
await access('dist/board-forge-bootstrap-package.zip');
await access('dist/hub-manifest.json');
const files=await readdir('dist/assets');
if(!files.length)throw new Error('Production bundle contains no assets.');
console.log('Bundle check passed:',files.length,'asset files and APK bootstrap hub assets.');
