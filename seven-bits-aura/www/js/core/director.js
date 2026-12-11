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
    fluid:  { name: 'Tinta Viva',        aff: { energy: 0.6, wet: 0.5, festive: 0.4, calm: 0.3, wind: 0.4 } },
    planet: { name: 'Mundo Mínimo',      aff: { night: 0.7, clear: 0.7, calm: 0.5, tech: 0.2 } },
    swarm:  { name: 'Enjambre',          aff: { energy: 0.7, festive: 0.7, tech: 0.6, night: 0.3 } },
    clouds: { name: 'Cielo Vivo',        aff: { day: 0.9, fog: 0.9, calm: 0.5, wet: 0.3, clear: 0.2 } },
    // familia «Naturaleza»: organismos generativos cuyo comportamiento sale del ADN del día
    phyllo:   { name: 'Fibonacci',       aff: { calm: 0.9, clear: 0.7, day: 0.5, festive: 0.6, tech: 0.2 } },
    physarum: { name: 'Micelio',         aff: { night: 0.9, wet: 0.7, tech: 0.7, energy: 0.4, fog: 0.4 } },
    turing:   { name: 'Morfogénesis',    aff: { wet: 0.8, cold: 0.5, calm: 0.5, wind: 0.6, tech: 0.4 } },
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
    const profile = opts.profile || A.Profile.get();
    const persona = A.Profile.vector(profile);
    const tone = A.Narrator.TONES[A.Profile.resolveTone(opts.tone, profile)];
    const theme = opts.theme || null, tp = theme && theme.proposal;
    const seed = hashString(ctx.daySeed + ':' + (opts.variant || 0) + ':' + (ctx.overrides.hour ?? '') + ':' + (ctx.overrides.weather ?? ''));
    const rng = new Rng(seed);
    const news = A.Narrator.pickNews(ctx, rng.fork('news'));
    const f = features(ctx, news.mood);
    const bias = (opts.prefs && opts.prefs.sceneBias) || {};
    const pa = A.Profile.sceneAffinity(profile);

    const scores = Object.entries(CATALOG).map(([id, def]) => {
      let s = 0;
      for (const k in def.aff) s += def.aff[k] * (f[k] || 0);
      const learned = (bias[id] || 0) * 0.55;
      const jitter = rng.float(0, 0.65); // variedad diaria controlada
      return { id, score: s + learned + (pa[id] || 0) * 0.45 + jitter, learned };
    }).sort((a, b) => b.score - a.score);

    const sceneId = opts.forceScene && CATALOG[opts.forceScene] ? opts.forceScene
      : tp && CATALOG[tp.scene] ? tp.scene : scores[0].id;
    // Contexto (hora, clima) + estilo (corriente/época/cultura) = paleta final.
    const contextPal = buildPalette(ctx, f, rng.fork('pal'), tone);
    const force = opts.forceLens && opts.forceLens.length ? opts.forceLens : tp ? [tp.lens] : null;
    const lensPick = A.Styles.choose(ctx, persona, profile.estilos, rng.fork('lens'), { force });
    const lens = lensPick.primary, lens2 = lensPick.secondary;
    const palette = A.Styles.applyPalette(contextPal, lens, rng.fork('lenspal'));

    const w = ctx.weather;
    const toAngle = ((w.windDir + 180) % 360) * Math.PI / 180; // hacia dónde sopla
    const precipMap = { rain: ['rain', 0.7], drizzle: ['rain', 0.32], storm: ['rain', 1], snow: ['snow', 0.75] };
    const pr = precipMap[w.kind] || ['none', 0];

    const params = {
      density: clamp(0.75 + f.energy * 0.45, 0.4, 1.4),
      speed: (0.55 + f.energy * 0.8) * tone.speed * (0.75 + persona.energy * 0.5),
      turbulence: (0.45 + f.wind * 0.9 + rng.float(0, 0.3)) * ((lens.params && lens.params.turbulence) || 1),
      glow: f.night ? 1 : 0.78,
      wind: { x: Math.sin(toAngle), y: -Math.cos(toAngle), strength: f.wind },
      precip: { type: pr[0], intensity: pr[1] },
      lightning: w.kind === 'storm',
      fog: w.kind === 'fog' ? 0.85 : w.kind === 'cloudy' ? 0.3 : 0,
      stars: clamp(f.night * (0.3 + f.clear)),
      moon: ctx.moon.illumination,
      bounce: tone.bounce,
      grain: tone.grain,
      // datos crudos para las escenas que dibujan el cielo y el planeta
      cloud: w.cloud != null ? clamp(w.cloud / 100) : ({ clear: 0.1, partly: 0.4, cloudy: 0.85, fog: 0.9, rain: 0.9, drizzle: 0.8, storm: 1, snow: 0.85 }[w.kind] || 0.4),
      sky: { hour: ctx.hour, sunrise: w.sunrise, sunset: w.sunset, doy: Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 864e5) },
      geo: { lat: ctx.place.lat, lon: ctx.place.lon },
    };

    const word = tp && tp.moodWord ? String(tp.moodWord).toUpperCase().slice(0, 12) : moodWord(ctx, f);
    const edition = lens2 ? `${lens.name} × ${lens2.name}` : lens.name;
    const P = A.Profile.PERSONAS[profile.persona] || A.Profile.PERSONAS.sonador;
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
      `perfil · ${P.name} · ritmo ${fx(profile.ritmo)} · edad ${A.Profile.AGES[profile.edad]}${profile.estilos.length ? ' · estilos ' + profile.estilos.length : ''}`,
      `estilo · ${lens.name} (${lens.era}, ${lens.origin}) por ${lensPick.reason}${lens2 ? ` × motivo de ${lens2.name}` : ''}`,
      theme ? `tema curado · «${theme.title}» (${theme.status === 'aprobado' ? 'aprobado por el curador' : 'vista previa'})` : 'tema curado · ninguno vigente hoy',
      `tono · ${tone.name} (${tone.rating}) → saturación ×${tone.sat}, ritmo ×${tone.speed}`,
      `decisión · «${CATALOG[sceneId].name}» con paleta «${palette.name}» · palabra ${word}`,
      `semilla · 0x${seed.toString(16).toUpperCase()} · única para este dispositivo y este día`,
    ];

    return {
      version: 1, provider: 'local', seed, variant: opts.variant || 0, dayKey: ctx.dayKey,
      scene: sceneId, sceneName: CATALOG[sceneId].name, palette, params, tone: tone.id,
      words: [A.Narrator.clock(ctx.hour), ctx.place.city.toUpperCase(), word, 'SEVEN·BITS'],
      moodWord: word, newsId: news.id, features: f, reasoning, persona,
      lens: { id: lens.id, name: lens.name, era: lens.era, origin: lens.origin, desc: lens.desc },
      lens2: lens2 ? { id: lens2.id, name: lens2.name } : null,
      motif: (lens2 || lens).motif, typography: lens.font, edition,
      themeId: theme ? theme.id : null, themeTitle: theme ? theme.title : null,
      title: CATALOG[sceneId].name + ' · ' + edition,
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
      tone: base.tone, preferences: opts.prefs && opts.prefs.sceneBias, catalog: Object.keys(CATALOG),
      lenses: A.Styles.LENSES.map((l) => l.id), lens: base.lens.id,
      profile: A.Profile.summary(opts.profile || A.Profile.get()), theme: base.themeTitle,
    };
    const res = await A.util.withTimeout(fetch(opts.endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }), 12000);
    if (!res.ok) throw new Error('director remoto ' + res.status);
    const ai = await res.json();
    const spec = Object.assign({}, base, { provider: 'remote' });
    if (ai.scene && CATALOG[ai.scene] && !opts.forceScene) { spec.scene = ai.scene; spec.sceneName = CATALOG[ai.scene].name; }
    const L = ai.lens && A.Styles.BY_ID[ai.lens];
    if (L && !(opts.forceLens && opts.forceLens.length)) {
      spec.lens = { id: L.id, name: L.name, era: L.era, origin: L.origin, desc: L.desc };
      spec.motif = spec.lens2 ? spec.motif : L.motif; spec.typography = L.font;
      spec.edition = spec.lens2 ? `${L.name} × ${spec.lens2.name}` : L.name;
    }
    if (ai.palette) for (const k of ['bg0', 'bg1', 'c1', 'c2', 'accent']) if (HEX.test(ai.palette[k] || '')) spec.palette[k] = ai.palette[k];
    if (ai.palette && ai.palette.name) spec.palette.name = String(ai.palette.name).slice(0, 40);
    if (ai.params) for (const k of ['density', 'speed', 'turbulence', 'glow']) if (typeof ai.params[k] === 'number') spec.params[k] = clamp(ai.params[k], 0.1, 2);
    if (ai.moodWord) { spec.moodWord = String(ai.moodWord).toUpperCase().slice(0, 12); spec.words[2] = spec.moodWord; }
    if (Array.isArray(ai.reasoning)) spec.reasoning = ['proveedor · modelo remoto'].concat(ai.reasoning.slice(0, 10).map(String));
    spec.title = spec.sceneName + ' · ' + spec.edition;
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
