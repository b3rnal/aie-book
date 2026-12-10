# Director IA · contrato y conexión de un modelo

La app tiene dos proveedores con **el mismo contrato**. El local (`www/js/core/director.js`) es heurístico, explicable y offline. El remoto delega la decisión creativa en un LLM.

## Petición (app → endpoint)

`POST {endpoint}` con `Content-Type: application/json`:

```json
{
  "context": {
    "city": "Ciudad de México", "country": "MX", "tz": "America/Mexico_City",
    "hour": 21.5, "dayPart": "noche", "season": "invierno", "moon": "creciente",
    "culture": "temporada decembrina",
    "weather": { "kind": "clear", "temp": 14.2, "wind": 8 }
  },
  "tone": "calm",
  "preferences": { "aurora": 0.36, "glyphs": -0.18 },
  "catalog": ["flow", "glyphs", "aurora", "typo", "glass", "neural"],
  "lenses": ["nouveau", "deco", "bauhaus", "…"],
  "lens": "deco",
  "profile": { "edad": "adulto", "persona": "festivo", "estilos": ["deco"], "intereses": ["arte"] },
  "theme": "Noches de posadas"
}
```

`preferences` son los sesgos aprendidos de las valoraciones (−1 a 1). `profile` es un **resumen sin datos personales** (edad por rango, personalidad, gustos) y solo se envía si activas el modelo remoto. `theme` es el tema curado activo, si lo hay.

## Respuesta (endpoint → app)

```json
{
  "scene": "aurora",
  "lens": "deco",
  "palette": { "name": "Noche de posadas", "bg0": "#06070f", "bg1": "#141a33", "c1": "#5fd3ff", "c2": "#c38bff", "accent": "#ffd36b" },
  "params": { "density": 0.9, "speed": 0.7, "turbulence": 0.8, "glow": 1.1 },
  "moodWord": "POSADA",
  "reasoning": ["señal · noche despejada y fría", "cultura · temporada decembrina → acento dorado", "decisión · Aurora con dorado festivo"]
}
```

Todos los campos son opcionales para la app: lo que falte o no valide (escena fuera del catálogo, color no hex, número fuera de 0.1–2) se toma del spec local. Si el endpoint tarda más de 12 s o falla, la app usa el motor local y lo anota en el razonamiento.

## Servidor de ejemplo con Claude

[`server/index.mjs`](../server/index.mjs) + [`lib/models.mjs`](../server/lib/models.mjs): Node sin framework, SDK oficial `@anthropic-ai/sdk`, modelo `claude-opus-5-5`, **salida estructurada** (`output_config.format` con JSON Schema estricto, así la respuesta siempre tiene la forma correcta), `effort: "low"` porque la decisión es corta y la latencia importa, y **fallbacks del lado del servidor** (`fallbacks: "default"`): si el modelo declina, la API reintenta en un modelo de respaldo dentro de la misma llamada.

```bash
cd server && npm install
ant auth login        # o exporta ANTHROPIC_API_KEY en el servidor
npm start             # http://localhost:8787/aura/director
```

En la app: **✦ → IA → Modelo remoto** → `http://<ip-de-tu-pc>:8787/aura/director`.

En producción, el endpoint debe ir detrás de autenticación propia y con límite de peticiones; la clave del modelo **nunca** vive en la app.

Las respuestas se guardan en caché **por zona, clima y día** (`data/cache.json`): mil usuarios en la misma ciudad y con el mismo tiempo cuestan una sola llamada. La variedad individual la pone el dispositivo (semilla propia, perfil, valoraciones).

## Noticias por personalidad

`GET /aura/news?country=MX` toma los titulares de `data/headlines.json` (sustitúyelos por tus fuentes con licencia), los reescribe en cada tono con el esquema `{ topic, positive, kids, fun, calm, serious, raw }` y pasa la versión `kids` por un clasificador de seguridad (IA local si `LOCAL_LLM_URL` está definido). Si no pasa, esa noticia no se muestra a menores.

## Temas curados

`POST /aura/themes/propose` recibe `{ title, brief, audience }` (la instrucción y lo que debe evitarse van en `brief`) y devuelve `{ lens, scene, tone, moodWord, headline, deck, rationale }`. La app guarda la propuesta como **propuesta**; solo tu aprobación la publica. `GET /aura/themes` sirve únicamente lo que marcaste como aprobado en `data/themes.json`.
