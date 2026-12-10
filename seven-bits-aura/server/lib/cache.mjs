// AURA · Caché por día: la clave para ofrecer la app GRATIS.
// El costo de IA escala con (zonas × temas × día), no con el número de usuarios:
// el primer teléfono de una zona paga la llamada; los demás leen la caché.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname } from 'node:path';

const FILE = process.env.AURA_CACHE_FILE || new URL('../data/cache.json', import.meta.url).pathname;
let store = {};
try { store = JSON.parse(readFileSync(FILE, 'utf8')); } catch { store = {}; }
let dirty = false;
setInterval(() => {
  if (!dirty) return;
  dirty = false;
  const today = new Date().toISOString().slice(0, 10);
  for (const k of Object.keys(store)) if (store[k].day < today) delete store[k]; // solo hoy
  mkdirSync(dirname(FILE), { recursive: true });
  writeFileSync(FILE, JSON.stringify(store));
}, 5000).unref();

export const keyOf = (...parts) => createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 24);

/** Devuelve lo cacheado hoy para `key` o ejecuta `fn` una sola vez (también con peticiones simultáneas). */
const inflight = new Map();
export async function cached(key, fn) {
  const today = new Date().toISOString().slice(0, 10);
  if (store[key] && store[key].day === today) return store[key].value;
  if (inflight.has(key)) return inflight.get(key);
  const p = (async () => {
    try { const value = await fn(); store[key] = { day: today, value }; dirty = true; return value; }
    finally { inflight.delete(key); }
  })();
  inflight.set(key, p);
  return p;
}
