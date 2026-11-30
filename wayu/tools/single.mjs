// Folds dist/wayu/ into one self-contained HTML file (script and styles inline), for sharing or a preview.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const dir = new URL('../../dist/wayu/', import.meta.url).pathname;
let html = readFileSync(join(dir, 'index.html'), 'utf8');
html = html.replace(/<script type="module" crossorigin src="\.\/([^"]+)"><\/script>/g, (_, f) => `<script type="module">${readFileSync(join(dir, f), 'utf8').replace(/<\/script/g, '<\\/script')}</script>`);
html = html.replace(/<link rel="stylesheet" crossorigin href="\.\/([^"]+)">/g, (_, f) => `<style>${readFileSync(join(dir, f), 'utf8')}</style>`);
writeFileSync(join(dir, 'wayu-single.html'), html);
console.log('wrote dist/wayu/wayu-single.html', (html.length / 1024).toFixed(0) + ' KB');
