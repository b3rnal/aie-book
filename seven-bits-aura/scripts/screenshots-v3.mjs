// Prueba visual v3: escenas de GPU con giroscopio simulado.
// Uso: node scripts/screenshots-v3.mjs [carpeta]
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
  try { const b = await readFile(p); res.writeHead(200, { 'Content-Type': MIME[extname(p)] || 'application/octet-stream' }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
}).listen(0);

const url = `http://localhost:${server.address().port}/index.html`;

await mkdir(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await page.addInitScript(() => { window.AURA_NO_IDLE = true; });   // capturas: la interfaz no se retira
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && m.text().includes('AURA'))) errors.push(m.type() + ': ' + m.text()); });
await page.addInitScript(() => localStorage.setItem('aura.profile.v1', JSON.stringify({ complete: true })));
await page.goto(url);
await page.waitForFunction(() => window.AURA.app && window.AURA.app.state.spec, null, { timeout: 20000 });
await page.waitForTimeout(2600);

/** Giroscopio simulado: emite orientación 30 veces por segundo. */
const tilt = (beta, gamma) => page.evaluate(([b, g]) => {
  clearInterval(window.__gyro);
  window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 60, gamma: 0 }));
  window.AURA.Sensors.recenter();
  window.__gyro = setInterval(() => window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: b, gamma: g })), 33);
}, [beta, gamma]);

const plan = [
  { name: '40-fluid', scene: 'fluid', hour: 21, weather: 'clear', tilt: [60, 0], wait: 3500 },
  { name: '41-fluid-tilt', scene: 'fluid', hour: 21, weather: 'clear', tilt: [60, 50], wait: 2500, keep: true },
  { name: '42-planet', scene: 'planet', hour: 19.5, weather: 'partly', tilt: [60, 0], wait: 2500 },
  { name: '43-planet-orbit', scene: 'planet', hour: 19.5, weather: 'partly', tilt: [80, -25], wait: 2200, keep: true },
  { name: '44-swarm-hora', scene: 'swarm', hour: 22, weather: 'clear', tilt: [60, 0], wait: 4200 },
  { name: '45-swarm-orbit', scene: 'swarm', hour: 22, weather: 'clear', tilt: [75, 30], wait: 9500, keep: true },
  { name: '46-clouds-tarde', scene: 'clouds', hour: 18.2, weather: 'partly', tilt: [60, 0], wait: 2500 },
  { name: '47-clouds-dia', scene: 'clouds', hour: 11, weather: 'cloudy', tilt: [45, 10], wait: 2500 },
  { name: '48-clouds-noche', scene: 'clouds', hour: 23, weather: 'partly', tilt: [60, 0], wait: 2500 },
  // familia Naturaleza (0.4): sistemas emergentes cuyo ADN sale del clima
  { name: '50-fibonacci-dia', scene: 'phyllo', hour: 12, weather: 'clear', tilt: [60, 0], wait: 4500 },
  { name: '51-fibonacci-tormenta', scene: 'phyllo', hour: 20, weather: 'storm', tilt: [60, 0], wait: 4500 },
  { name: '52-micelio-lluvia', scene: 'physarum', hour: 23, weather: 'rain', tilt: [60, 0], wait: 8000 },
  { name: '53-micelio-niebla', scene: 'physarum', hour: 8, weather: 'fog', tilt: [60, 0], wait: 8000 },
  { name: '54-morfogenesis-lluvia', scene: 'turing', hour: 9, weather: 'rain', tilt: [60, 0], wait: 7000 },
  { name: '55-morfogenesis-sol', scene: 'turing', hour: 15, weather: 'clear', tilt: [60, 0], wait: 7000 },
];
for (const s of plan) {
  await tilt(...s.tilt);
  if (!s.keep) {
    await page.evaluate(async (s) => {
      const app = window.AURA.app;
      app.state.forceScene = s.scene; app.state.ctx.overrides.weather = s.weather; app.state.ctx.overrides.hour = s.hour;
      await app.regenerate();
    }, s);
  }
  await page.waitForTimeout(s.wait);
  await page.screenshot({ path: join(out, s.name + '.png') });
  const info = await page.evaluate(() => ({ scene: window.AURA.app.engine.spec.scene, src: window.AURA.Sensors.source, t: window.AURA.Sensors.tilt, fps: Math.round(1000 / window.AURA.app.engine.ema) }));
  console.log(s.name, '→', info.scene, '· sensor', info.src, `tilt ${info.t.x.toFixed(2)},${info.t.y.toFixed(2)}`, '·', info.fps, 'fps (swiftshader)');
}

// Panel de ajustes por escena
await page.evaluate(() => { document.querySelector('#btn-panel').click(); document.querySelector('[data-tab="escena"]').click(); });
await page.waitForTimeout(600);
await page.screenshot({ path: join(out, '49-panel-escena.png') });
const cfgOk = await page.evaluate(() => {
  // el primer control de la escena activa, sea cual sea
  const r = document.querySelector('#scene-cfg input[data-k]'); if (!r) return 'sin controles';
  const k = r.dataset.k, v = +r.min + (+r.max - +r.min) * 0.8;
  r.value = v; r.dispatchEvent(new Event('input', { bubbles: true }));
  return Math.abs(window.AURA.app.state.env.cfg[k] - +r.value) < 1e-6 ? `ajuste en vivo (${k}) ✓` : 'el ajuste no llegó a la escena';
});
console.log('panel de escena →', cfgOk);

// Cambiar muchas veces de escena GPU no debe agotar contextos WebGL
const ctxOk = await page.evaluate(async () => {
  const app = window.AURA.app;
  for (let i = 0; i < 24; i++) { app.state.forceScene = ['fluid', 'planet', 'swarm', 'clouds', 'aurora', 'phyllo', 'physarum', 'turing'][i % 8]; await app.regenerate(); await new Promise((r) => setTimeout(r, 60)); }
  const c = app.engine.els.gl.__gl; return c && !c.isContextLost() ? 'contexto vivo tras 24 cambios ✓' : 'contexto perdido';
});
console.log('contextos →', ctxOk);
console.log(errors.length ? 'ERRORES:\n' + errors.join('\n') : 'Sin errores de consola ✓');
await browser.close(); server.close();
