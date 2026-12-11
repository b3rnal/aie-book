// Prueba visual v2: perfil, estilos, revista y flujo de curación de temas.
// Uso: node scripts/screenshots-v2.mjs [carpetaSalida]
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
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  const p = join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  try { const b = await readFile(p); res.writeHead(200, { 'Content-Type': MIME[extname(p)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); }
}).listen(0);

await mkdir(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await page.addInitScript(() => { window.AURA_NO_IDLE = true; });   // capturas: la interfaz no se retira
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/CORS|ERR_FAILED|Failed to load resource/.test(m.text())) errors.push(m.text()); });
const shot = (name) => page.screenshot({ path: join(out, name + '.png') });
const wait = (ms) => page.waitForTimeout(ms);

await page.goto(`http://localhost:${server.address().port}/index.html`);
await page.waitForFunction(() => window.AURA.app && window.AURA.app.state.spec, null, { timeout: 20000 });
// 1. Formulario inicial
await page.waitForSelector('#onboard.open', { timeout: 8000 });
await wait(900);
await shot('20-onboarding');
await page.click('[data-q="persona"] [data-v="festivo"]');
for (const l of ['deco', 'ukiyoe', 'popular_mx']) await page.click(`[data-q="estilos"] [data-v="${l}"]`);
for (const i of ['arte', 'ciencia', 'musica']) await page.click(`[data-q="intereses"] [data-v="${i}"]`);
await page.click('[data-q="texto"] [data-v="equilibrado"]');
await page.click('#onboard-form [data-act="save"]');
await wait(2600);
await shot('21-home-profile');
console.log('perfil →', await page.evaluate(() => AURA.app.state.spec.edition + ' · tono ' + AURA.app.state.spec.tone));

// 2. Lentes con su motivo
for (const [i, ids] of [['22', ['deco']], ['23', ['popular_mx']], ['24', ['ukiyoe']], ['25', ['synthwave']], ['26', ['bauhaus', 'andino']], ['27', ['islamica']]]) {
  await page.evaluate(async (f) => { const a = AURA.app; a.state.forceLens = f; a.state.forceScene = f[0] === 'synthwave' ? 'flow' : null; await a.regenerate(); }, ids);
  await wait(2200);
  await shot(`${i}-lens-${ids.join('-')}`);
  console.log(ids.join('+'), '→', await page.evaluate(() => AURA.app.state.spec.title));
}
await page.evaluate(async () => { const a = AURA.app; a.state.forceLens = []; a.state.forceScene = null; await a.regenerate(); });

// 3. Estudio: crear tema → propuesta IA → aprobar
await page.click('#btn-panel'); await wait(500);
await page.click('[data-tab="ajustes"]'); await page.click('#t-studio'); await page.click('[data-tab="estudio"]');
await page.click('#studio [data-act="new"]');
await page.fill('#studio [name="title"]', 'Noches de posadas');
await page.fill('#studio [name="brief"]', 'Celebrar las posadas y la Navidad con calidez familiar, luces y piñatas. Evitar consumismo.');
await page.click('#studio [data-act="propose"]');
await wait(700);
await shot('28-studio-proposal');
await page.click('#studio [data-act="approve"]');
await wait(2000);
console.log('tema aprobado →', await page.evaluate(() => AURA.app.state.spec.reasoning.find((r) => r.startsWith('tema curado'))));
await page.click('[data-tab="estilo"]'); await wait(500);
await shot('29-panel-estilo');
await page.click('#panel-grip'); await wait(600);

// 4. Revista
await page.evaluate(() => AURA.Reminders.add('Llamar a la abuela', new Date(Date.now() + 864e5).toISOString().slice(0, 16), 'weekly'));
await page.click('#btn-mag'); await wait(1500);
await shot('30-mag-portada');
const n = await page.$$eval('.page', (p) => p.length);
for (let i = 1; i < n; i++) {
  await page.evaluate((k) => document.querySelector(`.page[data-i="${k}"]`).scrollIntoView(), i);
  await wait(1500);
  await shot(`3${i}-mag-${await page.evaluate((k) => document.querySelector(`.page[data-i="${k}"]`).dataset.scene, i)}`);
}
// 5. Menor de edad: tonos bloqueados
const kid = await page.evaluate(async () => {
  const p = AURA.Profile.get(); p.edad = 'menor'; AURA.Profile.save(p);
  AURA.app.state.prefs.tone = 'raw'; await AURA.app.regenerate(); return AURA.app.state.spec.tone;
});
console.log('menor pide tono raw →', kid);
console.log(errors.length ? 'ERRORES:\n' + errors.join('\n') : 'Sin errores de consola ✓');
await browser.close(); server.close();
