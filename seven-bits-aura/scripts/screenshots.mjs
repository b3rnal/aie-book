// Prueba visual: sirve www/, abre la app en un viewport Android y captura cada escena.
// Uso: node scripts/screenshots.mjs [carpetaSalida] [escala]
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', 'www');
const out = process.argv[2] || join(here, '..', 'docs', 'shots');
const scale = +(process.argv[3] || 1);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };

const server = createServer(async (req, res) => {
  const p = join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  try { const b = await readFile(p); res.writeHead(200, { 'Content-Type': MIME[extname(p)] || 'application/octet-stream' }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
}).listen(0);
const url = `http://localhost:${server.address().port}/index.html`;

await mkdir(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: scale, isMobile: true, hasTouch: true });
await page.addInitScript(() => { window.AURA_NO_IDLE = true; });   // capturas: la interfaz no se retira
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });

// Perfil ya completado: esta prueba cubre escenas; el formulario lo cubre screenshots-v2.mjs
await page.addInitScript(() => localStorage.setItem('aura.profile.v1', JSON.stringify({ complete: true })));
await page.goto(url);
await page.waitForFunction(() => window.AURA.app && window.AURA.app.state.spec, null, { timeout: 20000 });
await page.waitForTimeout(3200);
await page.screenshot({ path: join(out, '00-auto.png') });

const scenes = ['flow', 'glyphs', 'aurora', 'typo', 'glass', 'neural'];
const plan = [
  ...scenes.map((s, i) => ({ name: `0${i + 1}-${s}`, scene: s })),
  { name: '07-glass-storm', scene: 'glass', weather: 'storm', hour: 22 },
  { name: '08-glass-snow', scene: 'glass', weather: 'snow', hour: 8 },
  { name: '09-aurora-dusk', scene: 'aurora', weather: 'clear', hour: 18.75 },
  { name: '10-typo-kids', scene: 'typo', weather: 'clear', hour: 11, tone: 'kids' },
];
for (const step of plan) {
  await page.evaluate(async (s) => {
    const app = window.AURA.app;
    app.state.forceScene = s.scene;
    if (s.weather) app.state.ctx.overrides.weather = s.weather; else delete app.state.ctx.overrides.weather;
    if (s.hour != null) app.state.ctx.overrides.hour = s.hour; else delete app.state.ctx.overrides.hour;
    if (s.tone) app.state.prefs.tone = s.tone;
    await app.regenerate();
  }, step);
  await page.waitForTimeout(step.scene === 'typo' ? 3500 : 2600);
  await page.screenshot({ path: join(out, step.name + '.png') });
  const info = await page.evaluate(() => ({ title: window.AURA.app.state.spec.title, scene: window.AURA.app.state.spec.scene, pal: [window.AURA.app.state.spec.palette.c1, window.AURA.app.state.spec.palette.c2] }));
  console.log(step.name, '→', info.scene, '·', info.title, info.pal.join(' '));
}

// Panel del Director abierto
await page.evaluate(async () => { const a = window.AURA.app; a.state.prefs.tone = 'calm'; a.state.forceScene = null; a.state.ctx.overrides = {}; await a.regenerate(); });
await page.click('#btn-panel');
await page.waitForTimeout(1400);
await page.screenshot({ path: join(out, '11-panel-ia.png') });
await page.click('[data-tab="tono"]');
await page.click('[data-tone="raw"]');
await page.waitForTimeout(900);
await page.screenshot({ path: join(out, '12-panel-tono.png') });

const fps = await page.evaluate(() => (1000 / window.AURA.app.engine.ema).toFixed(1));
console.log('fps (headless, software GL):', fps);
console.log(errors.length ? 'ERRORES:\n' + errors.join('\n') : 'Sin errores de consola ✓');
await browser.close();
server.close();
