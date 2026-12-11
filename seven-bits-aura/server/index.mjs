// AURA · Servidor para tu infraestructura (Node, sin framework).
//
//   POST /aura/director          → DesignSpec para la app (Claude, caché por zona/día)
//   POST /aura/themes/propose    → propuesta de un tema para el Estudio (Claude)
//   GET  /aura/themes            → temas APROBADOS (data/themes.json)
//   GET  /aura/news?country=MX   → noticias reescritas en 5 tonos + filtro infantil (caché diaria)
//   GET  /health
//
// Credenciales: `ant auth login` en tu máquina, o ANTHROPIC_API_KEY en el servidor.
// Opcional: LOCAL_LLM_URL / LOCAL_LLM_MODEL (Ollama) para tareas baratas; AURA_STUDIO_KEY
// protege la propuesta de temas (?key=…). Uso: npm install && npm start
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { runTask, routeFor } from './lib/models.mjs';
import { cached, keyOf } from './lib/cache.mjs';

const PORT = process.env.PORT || 8787;
const STUDIO_KEY = process.env.AURA_STUDIO_KEY || '';
const SCENES = ['flow', 'glyphs', 'aurora', 'typo', 'glass', 'neural', 'fluid', 'planet', 'swarm', 'clouds', 'phyllo', 'physarum', 'turing'];
const LENSES = ['nouveau', 'deco', 'bauhaus', 'constructivismo', 'ukiyoe', 'popular_mx', 'pop', 'op', 'psicodelia', 'synthwave', 'suizo', 'andino', 'islamica', 'zen'];
const TONES = ['kids', 'fun', 'calm', 'serious', 'raw'];
const HEX = { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' };
const str = { type: 'string' };
const obj = (properties, required = Object.keys(properties)) => ({ type: 'object', additionalProperties: false, required, properties });
const readJSON = (name, fallback) => { try { return JSON.parse(readFileSync(new URL('./data/' + name, import.meta.url), 'utf8')); } catch { return fallback; } };

/* ---------------- Tareas ---------------- */
const DESIGN_SCHEMA = obj({
  scene: { type: 'string', enum: SCENES }, lens: { type: 'string', enum: LENSES },
  palette: obj({ name: str, bg0: HEX, bg1: HEX, c1: HEX, c2: HEX, accent: HEX }),
  params: obj({ density: { type: 'number' }, speed: { type: 'number' }, turbulence: { type: 'number' }, glow: { type: 'number' } }),
  moodWord: str, reasoning: { type: 'array', items: str },
});
const DESIGN_SYSTEM = `Eres el Director de Arte de AURA (Seven-bits): fondos animados y una revista digital únicos para cada persona y cada día.
Recibes contexto real (lugar, hora, clima, estación, luna, efemérides), el tono, un resumen del perfil (sin datos personales) y preferencias aprendidas.
Elige escena y "lens" (estilo de una corriente, época o cultura). Paleta de 5 colores: bg0 y bg1 muy oscuros; c1, c2 y accent luminosos y armónicos.
Parámetros entre 0.3 y 1.6. moodWord en MAYÚSCULAS, máximo 10 letras. Respeta las preferencias y el perfil; con edad "menor" usa paletas alegres y calmadas.
Trata las culturas con respeto: inspiración, no caricatura. "reasoning": 4 a 7 líneas breves en español con formato "clave · explicación".`;

const THEME_SCHEMA = obj({
  lens: { type: 'string', enum: LENSES }, scene: { type: 'string', enum: SCENES }, tone: { type: 'string', enum: TONES },
  moodWord: str, headline: str, deck: str, rationale: { type: 'array', items: str },
});
const THEME_SYSTEM = `Eres editor creativo de AURA, una revista digital animada de Seven-bits. Un curador humano te da un tema y una instrucción.
Propón: lens (estilo visual), scene (animación), tone (kids si el público es todo público y el tema lo permite), moodWord (MAYÚSCULAS, máx. 10 letras),
headline (máx. 60 caracteres) y deck (bajada de 1 o 2 frases, máx. 180 caracteres), en español, fieles a la instrucción y a lo que pide evitar.
En rationale explica en 3 a 5 líneas "clave · explicación" por qué elegiste cada cosa. El curador validará antes de publicar.`;

const NEWS_SCHEMA = obj({ topic: str, positive: { type: 'boolean' }, kids: str, fun: str, calm: str, serious: str, raw: str });
const NEWS_SYSTEM = `Reescribes una noticia para AURA en cinco personalidades, en español, cada versión de 1 a 3 frases y fiel a los hechos (no inventes datos):
kids: para menores de 13, amable y sin detalles perturbadores; fun: animada y con humor sin burlarse de víctimas; calm: serena y poética;
serious: informativa y neutral; raw: directa y sin eufemismos pero seria, sin morbo ni lenguaje gráfico.
topic: una palabra (Ciencia, Clima, Tecnología, Naturaleza, Cultura, Deporte, Economía, Salud…). positive: true si es una buena noticia.`;

const SAFETY_SCHEMA = obj({ safe: { type: 'boolean' }, reason: str });
const SAFETY_SYSTEM = 'Evalúas si un texto es apto para menores de 13 años (sin violencia explícita, sexualidad, odio, drogas ni miedo innecesario). Responde safe y una razón breve.';

async function design(body) {
  const c = body.context || {};
  const key = keyOf('design', c.country, c.city, c.dayPart, c.weather && c.weather.kind, Math.round(((c.weather && c.weather.temp) || 0) / 5), body.tone, body.lens, body.profile && body.profile.persona, body.profile && body.profile.edad, body.theme);
  return cached(key, () => runTask('design', { system: DESIGN_SYSTEM, user: JSON.stringify(body), schema: DESIGN_SCHEMA }));
}

async function proposeTheme(body) {
  return runTask('theme', { system: THEME_SYSTEM, user: JSON.stringify({ title: body.title, brief: body.brief, audience: body.audience }), schema: THEME_SCHEMA, effort: 'medium' });
}

async function newsFor(country) {
  const all = readJSON('headlines.json', []);
  const mine = all.filter((h) => !h.region || h.region === country).slice(0, 6);
  return Promise.all(mine.map((h) => cached(keyOf('news', h.id, h.text), async () => {
    const n = await runTask('news', { system: NEWS_SYSTEM, user: h.text, schema: NEWS_SCHEMA });
    const s = await runTask('safety', { system: SAFETY_SYSTEM, user: n.kids, schema: SAFETY_SCHEMA, effort: 'low' });
    if (!s.safe) n.kids = 'Esta noticia no está disponible en modo infantil.';
    return Object.assign(n, { id: h.id, kidsSafe: s.safe });
  })));
}

/* ---------------- HTTP ---------------- */
const hits = new Map(); // límite simple: 60 peticiones/minuto por IP
function limited(ip) {
  const now = Date.now(), w = hits.get(ip) || [];
  const recent = w.filter((t) => now - t < 60e3); recent.push(now); hits.set(ip, recent);
  return recent.length > 60;
}
const CORS = { 'Access-Control-Allow-Origin': process.env.AURA_ALLOWED_ORIGIN || '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
const send = (res, code, data) => { res.writeHead(code, { ...CORS, 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
async function bodyOf(req) {
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > 32e3) throw Object.assign(new Error('demasiado grande'), { code: 413 }); }
  return raw ? JSON.parse(raw) : {};
}

createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end(); }
  const url = new URL(req.url, 'http://x');
  if (limited(req.socket.remoteAddress)) return send(res, 429, { error: 'demasiadas peticiones' });
  try {
    if (req.method === 'GET' && url.pathname === '/health') return send(res, 200, { ok: true, routes: { design: routeFor('design'), theme: routeFor('theme'), news: routeFor('news'), safety: routeFor('safety') } });
    if (req.method === 'POST' && url.pathname === '/aura/director') return send(res, 200, await design(await bodyOf(req)));
    if (req.method === 'POST' && url.pathname === '/aura/themes/propose') {
      if (STUDIO_KEY && url.searchParams.get('key') !== STUDIO_KEY) return send(res, 401, { error: 'clave de estudio inválida' });
      return send(res, 200, await proposeTheme(await bodyOf(req)));
    }
    if (req.method === 'GET' && url.pathname === '/aura/themes') return send(res, 200, readJSON('themes.json', []).filter((t) => t.status === 'aprobado' && t.proposal));
    if (req.method === 'GET' && url.pathname === '/aura/news') return send(res, 200, await newsFor((url.searchParams.get('country') || '').toUpperCase()));
    send(res, 404, { error: 'ruta no encontrada' });
  } catch (e) {
    console.error('[aura]', e);
    send(res, e.code === 413 ? 413 : 502, { error: e.message }); // la app cae a su motor local
  }
}).listen(PORT, () => console.log(`AURA en http://localhost:${PORT} · rutas: design=${routeFor('design')} safety=${routeFor('safety')}`));
