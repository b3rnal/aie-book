// AURA · Router de modelos: cada tarea va al modelo que le corresponde.
//
//   claude → decisiones creativas y redacción (Director, propuestas de tema, noticias por tono)
//   local  → tareas baratas y repetitivas (clasificación de seguridad infantil), vía Ollama
//
// Configuración por variables de entorno:
//   LOCAL_LLM_URL=http://localhost:11434   LOCAL_LLM_MODEL=llama3.1
//   ROUTE_DESIGN / ROUTE_THEME / ROUTE_NEWS / ROUTE_SAFETY = claude | local
// Sin modelo local configurado, todo va a Claude.
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic();
const LOCAL_URL = process.env.LOCAL_LLM_URL || '';
const LOCAL_MODEL = process.env.LOCAL_LLM_MODEL || 'llama3.1';

const DEFAULT_ROUTES = { design: 'claude', theme: 'claude', news: 'claude', safety: LOCAL_URL ? 'local' : 'claude' };
export function routeFor(task) {
  const r = process.env['ROUTE_' + task.toUpperCase()] || DEFAULT_ROUTES[task] || 'claude';
  return r === 'local' && !LOCAL_URL ? 'claude' : r;
}

/** Claude con salida estructurada: la respuesta siempre cumple `schema`. */
async function claudeJSON({ system, user, schema, effort = 'low', maxTokens = 4000 }) {
  const response = await client.beta.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: maxTokens,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default', // si el modelo declina, la API reintenta en un modelo de respaldo
    output_config: { effort, format: { type: 'json_schema', schema } },
    system,
    messages: [{ role: 'user', content: user }],
  });
  if (response.stop_reason === 'refusal') throw new Error('el modelo declinó la solicitud');
  const text = response.content.find((b) => b.type === 'text');
  if (!text) throw new Error('respuesta sin texto');
  return { data: JSON.parse(text.text), usage: response.usage, model: response.model };
}

/** Modelo local (Ollama, API nativa /api/chat) con formato JSON por esquema. */
async function localJSON({ system, user, schema }) {
  const res = await fetch(LOCAL_URL.replace(/\/$/, '') + '/api/chat', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: LOCAL_MODEL, stream: false, format: schema, options: { temperature: 0 },
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error('modelo local ' + res.status);
  const j = await res.json();
  return { data: JSON.parse(j.message.content), usage: { local: true }, model: LOCAL_MODEL };
}

/** Punto único de entrada: decide el modelo por tarea y registra el uso. */
export async function runTask(task, args) {
  const route = routeFor(task);
  const t0 = Date.now();
  const out = route === 'local' ? await localJSON(args) : await claudeJSON(args);
  console.log(`[model] ${task} → ${route}:${out.model} ${Date.now() - t0}ms`, out.usage && !out.usage.local ? `in=${out.usage.input_tokens} out=${out.usage.output_tokens}` : '');
  return out.data;
}
