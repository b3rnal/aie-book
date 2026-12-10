// Empaqueta www/ en un único HTML autocontenido (demo compartible / artefacto).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'www');
let html = readFileSync(join(root, 'index.html'), 'utf8');
const icon = 'data:image/svg+xml;base64,' + readFileSync(join(root, 'icons/icon.svg')).toString('base64');

html = html
  .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, f) => `<style>\n${readFileSync(join(root, f), 'utf8')}\n</style>`)
  .replace(/<script src="([^"]+)"><\/script>/g, (_, f) => `<script>\n${readFileSync(join(root, f), 'utf8').replace(/<\/script/gi, '<\\/script')}\n</script>`)
  .replace(/<link rel="manifest"[^>]*>\n?/, '')
  .replace(/href="icons\/icon.svg"/g, `href="${icon}"`);

const out = join(root, '..', 'dist', 'aura.html');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log('✓ dist/aura.html', (html.length / 1024).toFixed(1) + ' KB');
