/* AURA · Director IA
 * Convierte el contexto en un "DesignSpec": escena, paleta, parámetros, título y razonamiento.
 *
 *  contexto ─► vector de rasgos ─► puntuación por escena (+ preferencias aprendidas) ─► DesignSpec
 *
 * Dos proveedores con el MISMO contrato:
 *  - local:  motor heurístico determinista (funciona offline, en el dispositivo).
 *  - remote: un endpoint propio que consulta un LLM (p. ej. Claude) y devuelve un DesignSpec JSON.
 *            Ver docs/ai-director.md. Si falla, se cae con elegancia al motor local. */
(function (A) {
  'use strict';
  const { clamp, hsl, Rng, hashString, mixHex } = A.util;
  /** Interpola matices por el camino corto del círculo cromático (evita verdes turbios). */
  const hueLerp = (a, b, t) => { const d = ((b - a + 540) % 360) - 180; return a + d * clamp(t); };

  /** Catálogo de escenas y su afinidad con cada rasgo del contexto. */
  const CATALOG = {
    flow:   { name: 'Corrientes',        aff: { calm: 0.6, wind: 1.3, energy: 0.3, clear: 0.3 } },
    glyphs: { name: 'Código Vivo',       aff: { energy: 0.5, night: 0.5, tech: 0.9 } },
    aurora: { name: 'Aurora',            aff: { night: 1.1, cold: 0.9, clear: 0.7, calm: 0.5 } },
    typo:   { name: 'Tipografía Viva',   aff: { festive: 0.9, energy: 0.5, day: 0.5, clear: 0.2 } },
    glass:  { name: 'Cristal',           aff: { wet: 2.2, fog: 0.8, calm: 0.2 } },
    neural: { name: 'Red Neural',        aff: { tech: 1.0, energy: 0.4, night: 0.2 } },
  };

  const DAY_BASE = {
    madrugada: [238, 0.55], amanecer: [18, 0.75], 'mañana': [198, 0.62], 'mediodía': [190, 0.58],
    tarde: [34, 0.62], atardecer: [326, 0.62], noche: [252, 0.52],
  };
  const DAY_NOUN = {
    madrugada: 'Madrugada', amanecer: 'Alba', 'mañana': 'Mañana', 'mediodía': 'Cenit',
    tarde: 'Tarde', atardecer: 'Ocaso', noche: 'Noche',
  };

  function features(ctx, newsMood) {
    const w = ctx.weather;
    const dp = ctx.dayPart;
    const night = (dp === 'noche' || dp === 'madrugada') ? 1 : (dp === 'amanecer' || dp === 'atardecer') ? 0.5 : 0;
    const wetMap = { rain: 1, storm: 1, drizzle: 0.6, snow: 0.8, fog: 0.3 };
    const wet = wetMap[w.kind] || 0;
    const wind = clamp(w.windSpeed / 40);
    const cold = clamp((20 - w.temp) / 25);
    const clearSky = (w.kind === 'clear' || w.kind === 'partly') ? clamp(1 - (w.cloud || 0) / 120) : 0.1;
    const activity = Math.sin(clamp((ctx.hour - 6) / 16) * Math.PI); // pico a media tarde
    const energy = clamp(0.35 * wind + (w.kind === 'storm' ? 0.5 : 0) + 0.3 * activity + (newsMood === 'tech' ? 0.15 : 0));
    return {
      night, day: 1 - night, wet, wind, cold, clear: clearSky, energy, calm: 1 - energy,
      fog: w.kind === 'fog' ? 1 : w.kind === 'cloudy' ? 0.3 : 0,
      festive: ctx.culture ? 1 : 0,
      tech: 0.5 + (newsMood === 'tech' ? 0.4 : 0),
    };
  }

  function buildPalette(ctx, f, rng, tone) {
    const [baseHue, baseSat] = DAY_BASE[ctx.dayPart] || DAY_BASE.noche;
    const warmth = clamp((ctx.weather.temp - 5) / 30);
    let h = baseHue + rng.float(-22, 22);
    // La temperatura "tira" del matiz: calor → ámbar, frío → azul glaciar.
    // Calor: vira hacia rosas/violetas (como un cielo al atardecer), nunca a través del verde.
    if (warmth > 0.62) { h = ((h % 360) + 360) % 360; if (h > 70) h += 75 * clamp((warmth - 0.62) * 2.6); }
    if (warmth < 0.35) h = hueLerp(h, 212, (0.35 - warmth) * 1.6);
    const cloudy = ctx.weather.kind === 'cloudy' || ctx.weather.kind === 'fog';
    const s = clamp(baseSat * tone.sat * (cloudy ? 0.62 : 1), 0.08, 1);
    const spread = rng.pick([38, 52, 150, 180, 210]);
    const pal = {
      bg0: hsl(h + 8, s * 0.55, f.night ? 0.035 : 0.06),
      bg1: hsl(h + 24, s * 0.65, f.night ? 0.11 : 0.17),
      c1: hsl(h, s, 0.56),
      c2: hsl(h + spread * 0.5, s, 0.62),
      accent: hsl(h + spread, clamp(s * 1.1), 0.66),
    };
    if (ctx.culture) {
      pal.accent = ctx.culture.accent[0];
      pal.c2 = mixHex(pal.c2, ctx.culture.accent[1], 0.55);
    }
    const adj = ctx.weather.kind === 'storm' ? 'eléctrica'
      : ctx.weather.kind === 'rain' || ctx.weather.kind === 'drizzle' ? 'líquida'
      : ctx.weather.kind === 'snow' ? 'de escarcha'
      : ctx.weather.kind === 'fog' ? 'de bruma'
      : warmth > 0.7 ? 'de brasas' : warmth < 0.3 ? 'glacial' : f.energy > 0.55 ? 'vibrante' : 'serena';
    pal.name = DAY_NOUN[ctx.dayPart] + ' ' + adj;
    return pal;
  }

  function moodWord(ctx, f) {
    if (ctx.culture && ctx.culture.id === 'fiestas') return 'NAVIDAD';
    if (ctx.culture && ctx.culture.id === 'muertos') return 'OFRENDA';
    if (ctx.culture) return 'FIESTA';
    if (ctx.weather.kind === 'storm') return 'TRUENO';
    if (ctx.weather.kind === 'snow') return 'NIEVE';
    if (f.wet > 0.5) return 'LLUVIA';
    if (f.cold > 0.65) return 'ESCARCHA';
    if (f.night) return 'NOCTURNO';
    return f.energy > 0.5 ? 'PULSO' : 'CALMA';
  }

  /** Motor local: heurístico, determinista y explicable. */
  function generateLocal(ctx, opts) {
    const tone = A.Narrator.TONES[opts.tone] || A.Narrator.TONES.calm;
    const seed = hashString(ctx.daySeed + ':' + (opts.variant || 0) + ':' + (ctx.overrides.hour ?? '') + ':' + (ctx.overrides.weather ?? ''));
    const rng = new Rng(seed);
    const news = A.Narrator.pickNews(ctx, rng.fork('news'));
    const f = features(ctx, news.mood);
    const bias = (opts.prefs && opts.prefs.sceneBias) || {};

    const scores = Object.entries(CATALOG).map(([id, def]) => {
      let s = 0;
      for (const k in def.aff) s += def.aff[k] * (f[k] || 0);
      const learned = (bias[id] || 0) * 0.55;
      const jitter = rng.float(0, 0.65); // variedad diaria controlada
      return { id, score: s + learned + jitter, learned };
    }).sort((a, b) => b.score - a.score);

    const sceneId = opts.forceScene && CATALOG[opts.forceScene] ? opts.forceScene : scores[0].id;
    const palette = buildPalette(ctx, f, rng.fork('pal'), tone);

    const w = ctx.weather;
    const toAngle = ((w.windDir + 180) % 360) * Math.PI / 180; // hacia dónde sopla
    const precipMap = { rain: ['rain', 0.7], drizzle: ['rain', 0.32], storm: ['rain', 1], snow: ['snow', 0.75] };
    const pr = precipMap[w.kind] || ['none', 0];

    const params = {
      density: clamp(0.75 + f.energy * 0.45, 0.4, 1.4),
      speed: (0.55 + f.energy * 0.8) * tone.speed,
      turbulence: 0.45 + f.wind * 0.9 + rng.float(0, 0.3),
      glow: f.night ? 1 : 0.78,
      wind: { x: Math.sin(toAngle), y: -Math.cos(toAngle), strength: f.wind },
      precip: { type: pr[0], intensity: pr[1] },
      lightning: w.kind === 'storm',
      fog: w.kind === 'fog' ? 0.85 : w.kind === 'cloudy' ? 0.3 : 0,
      stars: clamp(f.night * (0.3 + f.clear)),
      moon: ctx.moon.illumination,
      bounce: tone.bounce,
      grain: tone.grain,
    };

    const word = moodWord(ctx, f);
    const fx = (n) => n.toFixed(2);
    const winner = scores.find((s) => s.id === sceneId);
    const reasoning = [
      `señal · zona ${ctx.tz} → ${ctx.place.city}, ${ctx.place.countryName} (${ctx.place.source})`,
      `señal · ${A.Narrator.clock(ctx.hour)} · ${ctx.dayPart} · ${ctx.season} · ${ctx.moon.name} ${Math.round(ctx.moon.illumination * 100)}%`,
      `señal · ${Math.round(w.temp)}°C · ${w.label} · viento ${Math.round(w.windSpeed)} km/h ${w.compass}${w.simulated ? ' · [simulado]' : ''}`,
      ctx.culture ? `cultura · ${ctx.culture.label} detectada → acentos festivos` : 'cultura · sin efemérides relevantes hoy',
      `rasgos · calma ${fx(f.calm)} · energía ${fx(f.energy)} · humedad ${fx(f.wet)} · frío ${fx(f.cold)} · cielo ${fx(f.clear)}`,
      'ranking · ' + scores.slice(0, 3).map((s) => `${CATALOG[s.id].name} ${fx(s.score)}`).join(' › '),
      winner && winner.learned ? `memoria · preferencia aprendida ${winner.learned > 0 ? '+' : ''}${fx(winner.learned)} para ${CATALOG[sceneId].name}` : 'memoria · aún sin valoraciones para esta escena',
      `tono · ${tone.name} (${tone.rating}) → saturación ×${tone.sat}, ritmo ×${tone.speed}`,
      `decisión · «${CATALOG[sceneId].name}» con paleta «${palette.name}» · palabra ${word}`,
      `semilla · 0x${seed.toString(16).toUpperCase()} · única para este dispositivo y este día`,
    ];

    return {
      version: 1, provider: 'local', seed, variant: opts.variant || 0, dayKey: ctx.dayKey,
      scene: sceneId, sceneName: CATALOG[sceneId].name, palette, params, tone: tone.id,
      words: [A.Narrator.clock(ctx.hour), ctx.place.city.toUpperCase(), word, 'SEVEN·BITS'],
      moodWord: word, newsId: news.id, features: f, reasoning,
      title: CATALOG[sceneId].name + ' · ' + palette.name,
    };
  }

  const HEX = /^#[0-9a-f]{6}$/i;
  /** Proveedor remoto: mismo contrato, decisiones de un LLM. El spec local actúa como red de seguridad. */
  async function generateRemote(ctx, opts) {
    const base = generateLocal(ctx, opts);
    const body = {
      context: {
        city: ctx.place.city, country: ctx.place.country, tz: ctx.tz, hour: ctx.hour, dayPart: ctx.dayPart,
        season: ctx.season, moon: ctx.moon.name, culture: ctx.culture && ctx.culture.label,
        weather: { kind: ctx.weather.kind, temp: ctx.weather.temp, wind: ctx.weather.windSpeed },
      },
      tone: opts.tone, preferences: opts.prefs && opts.prefs.sceneBias, catalog: Object.keys(CATALOG),
    };
    const res = await A.util.withTimeout(fetch(opts.endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }), 12000);
    if (!res.ok) throw new Error('director remoto ' + res.status);
    const ai = await res.json();
    const spec = Object.assign({}, base, { provider: 'remote' });
    if (ai.scene && CATALOG[ai.scene]) { spec.scene = ai.scene; spec.sceneName = CATALOG[ai.scene].name; }
    if (ai.palette) for (const k of ['bg0', 'bg1', 'c1', 'c2', 'accent']) if (HEX.test(ai.palette[k] || '')) spec.palette[k] = ai.palette[k];
    if (ai.palette && ai.palette.name) spec.palette.name = String(ai.palette.name).slice(0, 40);
    if (ai.params) for (const k of ['density', 'speed', 'turbulence', 'glow']) if (typeof ai.params[k] === 'number') spec.params[k] = clamp(ai.params[k], 0.1, 2);
    if (ai.moodWord) { spec.moodWord = String(ai.moodWord).toUpperCase().slice(0, 12); spec.words[2] = spec.moodWord; }
    if (Array.isArray(ai.reasoning)) spec.reasoning = ['proveedor · modelo remoto'].concat(ai.reasoning.slice(0, 10).map(String));
    spec.title = spec.sceneName + ' · ' + spec.palette.name;
    return spec;
  }

  async function generate(ctx, opts = {}) {
    if (opts.provider === 'remote' && opts.endpoint) {
      try { return await generateRemote(ctx, opts); } catch (e) {
        const spec = generateLocal(ctx, opts);
        spec.reasoning.unshift('aviso · director remoto no disponible (' + e.message + ') → motor local');
        return spec;
      }
    }
    return generateLocal(ctx, opts);
  }

  A.Director = { generate, CATALOG, features };
})(window.AURA);
