// AURA · Director remoto: endpoint Node mínimo (sin framework).
// Recibe el contexto que envía la app y devuelve un DesignSpec JSON decidido por Claude.
// Credenciales: `ant auth login` en tu máquina, o ANTHROPIC_API_KEY en el servidor.
// Uso: cd server && npm install && npm start  → POST http://localhost:8787/aura/director
import { createServer } from 'node:http';
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic();
const PORT = process.env.PORT || 8787;
const CATALOG = ['flow', 'glyphs', 'aurora', 'typo', 'glass', 'neural'];
const HEX = { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' };

// Esquema estricto: la respuesta del modelo SIEMPRE tiene esta forma.
const DESIGN_SPEC = {
  type: 'object',
  additionalProperties: false,
  required: ['scene', 'palette', 'params', 'moodWord', 'reasoning'],
  properties: {
    scene: { type: 'string', enum: CATALOG },
    palette: {
      type: 'object', additionalProperties: false,
      required: ['name', 'bg0', 'bg1', 'c1', 'c2', 'accent'],
      properties: { name: { type: 'string' }, bg0: HEX, bg1: HEX, c1: HEX, c2: HEX, accent: HEX },
    },
    params: {
      type: 'object', additionalProperties: false,
      required: ['density', 'speed', 'turbulence', 'glow'],
      properties: { density: { type: 'number' }, speed: { type: 'number' }, turbulence: { type: 'number' }, glow: { type: 'number' } },
    },
    moodWord: { type: 'string' },
    reasoning: { type: 'array', items: { type: 'string' } },
  },
};

const SYSTEM = `Eres el Director de Arte de AURA, una app de Seven-bits que genera fondos de pantalla animados únicos.
Recibes el contexto real del usuario (lugar, hora, clima, estación, luna, efemérides, tono elegido y sus preferencias aprendidas).
Decide la escena del catálogo, una paleta de 5 colores (bg0 y bg1 muy oscuros para fondo, c1/c2/accent luminosos y armónicos),
parámetros entre 0.3 y 1.6, y una palabra de ánimo en MAYÚSCULAS de máximo 10 letras.
Escenas: flow=partículas en el viento, glyphs=glifos que forman la hora, aurora=aurora boreal shader, typo=letras con física,
glass=clima en una ventana (ideal con lluvia, nieve o niebla), neural=red neuronal (tecnología).
Respeta las preferencias (sesgo positivo = le gusta). El tono "kids" exige paletas alegres y calmadas; "raw" admite contraste duro.
En "reasoning" da de 4 a 7 líneas breves en español con formato "clave · explicación".`;

async function decide(body) {
  const response = await client.beta.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default', // si el modelo declina, la API reintenta en el modelo de respaldo adecuado
    output_config: { effort: 'low', format: { type: 'json_schema', schema: DESIGN_SPEC } },
    system: SYSTEM,
    messages: [{ role: 'user', content: JSON.stringify(body) }],
  });
  if (response.stop_reason === 'refusal') throw new Error('el modelo declinó la solicitud');
  const text = response.content.find((b) => b.type === 'text');
  if (!text) throw new Error('respuesta sin texto');
  return JSON.parse(text.text);
}

createServer(async (req, res) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  if (req.method !== 'POST' || req.url !== '/aura/director') { res.writeHead(404, cors); return res.end(); }
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > 32e3) { res.writeHead(413, cors); return res.end(); } }
  try {
    const spec = await decide(JSON.parse(raw));
    res.writeHead(200, { ...cors, 'Content-Type': 'application/json' });
    res.end(JSON.stringify(spec));
  } catch (e) {
    console.error('[director]', e);
    res.writeHead(502, { ...cors, 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: e.message })); // la app cae al motor local
  }
}).listen(PORT, () => console.log(`AURA Director escuchando en http://localhost:${PORT}/aura/director`));
