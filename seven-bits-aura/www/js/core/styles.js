/* AURA · Estilos: corrientes, épocas y culturas como "lentes" de diseño.
 * Cada lente aporta paletas curadas, tipografía y un MOTIVO animado propio.
 * Son interpretaciones inspiradas en lenguajes visuales históricos, no copias de obras.
 * Dos lentes pueden fusionarse: la paleta/tipografía de una + el motivo de otra. */
(function (A) {
  'use strict';
  const { rgba, mixHex, TAU, clamp } = A.util;

  const F = {
    serif: "'Playfair Display', Didot, 'Bodoni 72', 'Noto Serif', Georgia, serif",
    soft: "'Cormorant Garamond', 'Hoefler Text', 'Noto Serif', Georgia, serif",
    geo: "Futura, 'Century Gothic', 'Avenir Next', Roboto, system-ui, sans-serif",
    cond: "'Bebas Neue', Oswald, 'Arial Narrow', 'Roboto Condensed', sans-serif-condensed, Impact, sans-serif",
    round: "ui-rounded, 'SF Pro Rounded', Nunito, 'Varela Round', system-ui, sans-serif",
    mono: "ui-monospace, 'SF Mono', 'JetBrains Mono', 'Roboto Mono', monospace",
    sans: "'Helvetica Neue', Helvetica, Arial, Roboto, sans-serif",
  };
  const T = (family, weight, kase = 'none', spacing = '0', style = 'normal') => ({ family, weight, case: kase, spacing, style });

  /** traits: afinidad con el vector de personalidad (energy, play, formal, calm, edge). */
  const LENSES = [
    { id: 'nouveau', name: 'Art Nouveau', era: '1890–1910', origin: 'Europa', motif: 'vines',
      desc: 'Curvas orgánicas, látigos vegetales y ocres suaves.', traits: { calm: 0.6, formal: 0.5, energy: 0.2 },
      font: T(F.soft, 600, 'none', '0.01em', 'italic'), keywords: ['naturaleza', 'primavera', 'flor', 'bosque', 'jardín'],
      palettes: [{ bg0: '#0f120b', bg1: '#252a18', c1: '#c4ae6f', c2: '#8fae7b', accent: '#d98c5f' }, { bg0: '#120e0a', bg1: '#2b2318', c1: '#c8a96a', c2: '#9cbf96', accent: '#b5654a' }] },
    { id: 'deco', name: 'Art Déco', era: '1920–1939', origin: 'Global', motif: 'sunburst',
      desc: 'Rayos de sol, simetría, oro sobre negro: el glamour de la era del jazz.', traits: { formal: 0.8, energy: 0.4, play: 0.3 },
      font: T(F.cond, 700, 'uppercase', '0.22em'), keywords: ['gala', 'fiesta', 'navidad', 'año nuevo', 'lujo', 'jazz'],
      palettes: [{ bg0: '#07080a', bg1: '#141a1f', c1: '#d4af37', c2: '#f1d88b', accent: '#2fa8a0' }, { bg0: '#0a0708', bg1: '#1d1418', c1: '#c9a227', c2: '#efe0b0', accent: '#b34a5c' }] },
    { id: 'bauhaus', name: 'Bauhaus', era: '1919–1933', origin: 'Alemania', motif: 'bauhaus',
      desc: 'Círculo, cuadrado, triángulo y primarios: la forma sigue a la función.', traits: { formal: 0.6, play: 0.5, edge: 0.3 },
      font: T(F.geo, 800, 'none', '-0.01em'), keywords: ['arte', 'diseño', 'museo', 'arquitectura', 'escuela'],
      palettes: [{ bg0: '#0d0d0f', bg1: '#1c1c22', c1: '#e63b2e', c2: '#f2c230', accent: '#2f6fd6' }, { bg0: '#101012', bg1: '#20201f', c1: '#2f6fd6', c2: '#e63b2e', accent: '#f2c230' }] },
    { id: 'constructivismo', name: 'Constructivismo', era: '1915–1930', origin: 'Rusia', motif: 'diagonals',
      desc: 'Diagonales enérgicas, rojo y negro, tipografía como grito.', traits: { edge: 0.8, energy: 0.7 },
      font: T(F.cond, 800, 'uppercase', '0.06em'), keywords: ['deporte', 'mundial', 'futbol', 'trabajo', 'revolución', 'protesta'],
      palettes: [{ bg0: '#0b0a09', bg1: '#1e1a16', c1: '#d7261e', c2: '#efe6d2', accent: '#f2b134' }] },
    { id: 'ukiyoe', name: 'Grabado japonés', era: 'Periodo Edo · 1603–1868', origin: 'Japón', motif: 'waves',
      desc: 'Índigo, olas en escamas y espuma: el mundo flotante del ukiyo-e.', traits: { calm: 0.7, formal: 0.4 },
      font: T(F.serif, 600, 'none', '0.04em'), keywords: ['mar', 'océano', 'agua', 'playa', 'lluvia', 'ola', 'japón', 'hanami'],
      palettes: [{ bg0: '#060a14', bg1: '#122042', c1: '#4a7bc0', c2: '#e8dcc3', accent: '#e0603e' }, { bg0: '#07101a', bg1: '#163044', c1: '#4f8fb0', c2: '#f0e6d2', accent: '#c94f3d' }] },
    { id: 'popular_mx', name: 'Arte popular mexicano', era: 'Tradición viva', origin: 'México', motif: 'papel',
      desc: 'Papel picado, rosa mexicano y cempasúchil: fiesta hecha a mano.', traits: { play: 0.9, energy: 0.8 },
      font: T(F.round, 800, 'none', '0.01em'), keywords: ['muertos', 'ofrenda', 'posada', 'fiesta', 'méxico', 'cempasúchil', 'independencia'],
      palettes: [{ bg0: '#12040c', bg1: '#2b0a22', c1: '#ff2e88', c2: '#ffcc00', accent: '#00b3a4' }, { bg0: '#0d0612', bg1: '#28103a', c1: '#ff7a00', c2: '#b06cf0', accent: '#ff2e88' }] },
    { id: 'pop', name: 'Pop Art', era: '1955–1970', origin: 'EE. UU. y Reino Unido', motif: 'halftone',
      desc: 'Puntos de imprenta, colores planos y descaro de cómic.', traits: { play: 0.8, energy: 0.7, edge: 0.4 },
      font: T(F.cond, 800, 'uppercase', '0.03em'), keywords: ['amor', 'cómic', 'cine', 'moda', 'compras', 'música'],
      palettes: [{ bg0: '#0a0a12', bg1: '#18183a', c1: '#ff2d55', c2: '#ffd60a', accent: '#00b4ff' }] },
    { id: 'op', name: 'Op Art', era: 'Década de 1960', origin: 'Europa', motif: 'stripes',
      desc: 'Ilusión óptica: franjas y círculos que vibran.', traits: { edge: 0.7, formal: 0.5 },
      font: T(F.geo, 700, 'uppercase', '0.12em'), keywords: ['ilusión', 'ciencia', 'ojo', 'matemática'],
      palettes: [{ bg0: '#050505', bg1: '#161616', c1: '#f2f2f2', c2: '#9a9a9a', accent: '#ff3b30' }] },
    { id: 'psicodelia', name: 'Psicodelia', era: '1965–1972', origin: 'Global', motif: 'none',
      desc: 'Color líquido y turbulento, sin bordes.', traits: { play: 0.8, energy: 0.7, edge: 0.5 },
      font: T(F.round, 800, 'none', '0'), keywords: ['festival', 'concierto', 'verano', 'música'], params: { turbulence: 1.5 },
      palettes: [{ bg0: '#0c0414', bg1: '#2a0b3d', c1: '#ff5ec4', c2: '#ffb000', accent: '#3cf0c5' }] },
    { id: 'synthwave', name: 'Synthwave', era: 'Años 80, reinterpretados', origin: 'Global', motif: 'grid',
      desc: 'Neón, sol rayado y una rejilla infinita hacia el horizonte.', traits: { energy: 0.7, edge: 0.6, play: 0.5 },
      font: T(F.mono, 700, 'uppercase', '0.18em'), keywords: ['tecnología', 'ia', 'código', 'futuro', 'videojuego', 'noche'],
      palettes: [{ bg0: '#07031a', bg1: '#1c0b3a', c1: '#ff2bd6', c2: '#20e3ff', accent: '#ff9e2c' }] },
    { id: 'suizo', name: 'Estilo tipográfico suizo', era: '1950–1970', origin: 'Suiza', motif: 'swiss',
      desc: 'Retícula, aire, Helvética y un solo rojo.', traits: { formal: 0.9, calm: 0.4 },
      font: T(F.sans, 800, 'none', '-0.03em'), keywords: ['negocios', 'finanzas', 'informe', 'datos', 'noticias'],
      palettes: [{ bg0: '#0c0c0c', bg1: '#1a1a1a', c1: '#ffffff', c2: '#c8c8c8', accent: '#e3000f' }] },
    { id: 'andino', name: 'Textil andino', era: 'Tradición milenaria', origin: 'Andes', motif: 'andean',
      desc: 'Rombos escalonados y colores de lana teñida.', traits: { play: 0.5, energy: 0.5, calm: 0.3 },
      font: T(F.geo, 800, 'uppercase', '0.1em'), keywords: ['textil', 'andes', 'montaña', 'tradición', 'perú', 'bolivia'],
      palettes: [{ bg0: '#120806', bg1: '#2a1410', c1: '#d9412b', c2: '#f2b134', accent: '#2b8c84' }, { bg0: '#0e0812', bg1: '#24142c', c1: '#9b52c4', c2: '#f28c28', accent: '#e8d5b0' }] },
    { id: 'islamica', name: 'Geometría islámica', era: 'Siglos VIII–XVII', origin: 'Del Magreb a Asia Central', motif: 'stars',
      desc: 'Estrellas teseladas que se repiten hasta el infinito.', traits: { formal: 0.7, calm: 0.6 },
      font: T(F.serif, 600, 'none', '0.05em'), keywords: ['geometría', 'patrón', 'ramadán', 'arquitectura', 'infinito'],
      palettes: [{ bg0: '#050b10', bg1: '#0d2030', c1: '#21a0a0', c2: '#e3c16f', accent: '#4a6fd0' }] },
    { id: 'zen', name: 'Minimalismo zen', era: 'Tradición wabi-sabi', origin: 'Japón', motif: 'enso',
      desc: 'Vacío, papel cálido y un solo trazo de tinta.', traits: { calm: 1, formal: 0.4 },
      font: T(F.serif, 400, 'none', '0.08em'), keywords: ['calma', 'meditación', 'bienestar', 'silencio', 'invierno'],
      palettes: [{ bg0: '#0e0d0c', bg1: '#1f1c19', c1: '#d8cfc0', c2: '#9b9184', accent: '#c0392b' }] },
  ];
  const BY_ID = Object.fromEntries(LENSES.map((l) => [l.id, l]));

  /** Momento cultural → lente sugerida. */
  const CULTURE_LENS = { muertos: 'popular_mx', patrias: 'popular_mx', fiestas: 'deco', nuevo: 'deco', amor: 'pop', halloween: 'pop' };

  /**
   * Elige lente(s) para hoy. Puntúa preferencias del perfil, afinidad con la personalidad,
   * la cultura del día y un toque de azar sembrado. Puede devolver una FUSIÓN de dos lentes.
   */
  function choose(ctx, persona, chosenIds, rng, opts = {}) {
    if (opts.force && opts.force.length) {
      const a = BY_ID[opts.force[0]], b = BY_ID[opts.force[1]] || null;
      if (a) return { primary: a, secondary: b, scores: [], reason: 'forzado' };
    }
    const chosen = new Set(chosenIds || []);
    const cultureId = ctx.culture && CULTURE_LENS[ctx.culture.id];
    const scores = LENSES.map((l) => {
      let s = chosen.size ? (chosen.has(l.id) ? 1.2 : -0.2) : 0;
      for (const k in l.traits) s += l.traits[k] * (persona[k] || 0) * 0.8;
      if (cultureId === l.id) s += 0.9;
      return { id: l.id, score: s + rng.float(0, 0.55) };
    }).sort((x, y) => y.score - x.score);
    const primary = BY_ID[scores[0].id];
    // Fusión: si el segundo lugar compite de cerca, aporta su motivo.
    const second = BY_ID[scores[1].id];
    const fuse = second.motif !== 'none' && scores[0].score - scores[1].score < 0.35 && rng.chance(0.65);
    return { primary, secondary: fuse ? second : null, scores, reason: cultureId === primary.id ? 'cultura' : chosen.has(primary.id) ? 'perfil' : 'afinidad' };
  }

  /** Paleta final: el contexto (hora, clima) se funde con la paleta curada de la lente. */
  function applyPalette(contextPal, lens, rng, dominance = 0.68) {
    const p = rng.pick(lens.palettes);
    const out = {};
    for (const k of ['bg0', 'bg1', 'c1', 'c2', 'accent']) out[k] = mixHex(contextPal[k], p[k], k.startsWith('bg') ? dominance * 0.8 : dominance);
    out.name = contextPal.name;
    return out;
  }

  /* ================== Motivos animados (capa de estilo) ================== */
  function off(W, H) { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }

  const MOTIFS = {
    none: () => null,

    sunburst(c, W, H, d, pal) {
      return (t) => {
        const R = Math.hypot(W, H), cx = W / 2, cy = H * 1.02;
        c.save(); c.translate(cx, cy); c.rotate(Math.sin(t * 0.00018) * 0.05);
        c.strokeStyle = rgba(pal.c1, 0.2); c.lineWidth = 1.1 * d; c.beginPath();
        for (let i = 0; i < 48; i++) { const a = Math.PI + (i / 47) * Math.PI; c.moveTo(Math.cos(a) * R * 0.14, Math.sin(a) * R * 0.14); c.lineTo(Math.cos(a) * R, Math.sin(a) * R); }
        c.stroke();
        const step = R * 0.075, shift = (t * 0.012 * d) % step;
        for (let k = 1; k <= 9; k++) {
          c.strokeStyle = rgba(k % 2 ? pal.c1 : pal.c2, 0.16); c.lineWidth = (k % 3 ? 1 : 2.4) * d;
          c.beginPath(); c.arc(0, 0, step * k + shift, Math.PI, TAU); c.stroke();
        }
        c.restore();
        c.strokeStyle = rgba(pal.c1, 0.38); c.lineWidth = 1.2 * d;
        c.strokeRect(14 * d, 14 * d, W - 28 * d, H - 28 * d);
        c.strokeStyle = rgba(pal.c1, 0.2);
        c.strokeRect(20 * d, 20 * d, W - 40 * d, H - 40 * d);
      };
    },

    vines(c, W, H, d, pal, rng) {
      const vines = Array.from({ length: 7 }, (_, i) => {
        const left = i % 2 === 0;
        const y0 = H * rng.float(0.05, 0.95);
        return { x0: left ? 0 : W, y0, x1: W * (left ? rng.float(0.3, 0.55) : rng.float(0.45, 0.7)), y1: y0 + rng.float(-0.25, 0.25) * H, curl: rng.float(18, 40) * d, ph: rng.float(0, TAU), col: rng.pick([pal.c1, pal.c2, pal.accent]) };
      });
      return (t) => {
        c.lineCap = 'round';
        for (const v of vines) {
          const sw = Math.sin(t * 0.0005 + v.ph) * 24 * d;
          c.strokeStyle = rgba(v.col, 0.28); c.lineWidth = 1.6 * d;
          c.beginPath(); c.moveTo(v.x0, v.y0);
          c.bezierCurveTo(v.x0 + (v.x1 - v.x0) * 0.4, v.y0 - 120 * d + sw, v.x1 - (v.x1 - v.x0) * 0.3, v.y1 + 110 * d - sw, v.x1, v.y1);
          c.stroke();
          // remate en espiral (látigo)
          c.beginPath();
          for (let a = 0; a < TAU * 1.6; a += 0.2) { const r = v.curl * (1 - a / (TAU * 1.7)); const x = v.x1 + Math.cos(a + v.ph + sw * 0.01) * r, y = v.y1 + Math.sin(a + v.ph + sw * 0.01) * r; a ? c.lineTo(x, y) : c.moveTo(x, y); }
          c.stroke();
          c.fillStyle = rgba(v.col, 0.22);
          c.beginPath(); c.ellipse((v.x0 + v.x1) / 2, (v.y0 + v.y1) / 2 - 40 * d + sw * 0.5, 10 * d, 4 * d, 0.6, 0, TAU); c.fill();
        }
      };
    },

    bauhaus(c, W, H, d, pal, rng) {
      const cols = [pal.c1, pal.c2, pal.accent];
      const shapes = Array.from({ length: 7 }, (_, i) => ({
        k: i % 4, x: rng.float(0, W), y: rng.float(0, H), s: rng.float(50, 150) * d, col: cols[i % 3],
        vx: rng.float(-0.12, 0.12) * d, vy: rng.float(-0.1, 0.1) * d, r: rng.float(0, TAU), vr: rng.float(-0.0006, 0.0006),
      }));
      return (t, dt) => {
        for (const s of shapes) {
          s.x = (s.x + s.vx * dt / 16 + W + s.s) % (W + s.s * 2) - s.s; s.y = (s.y + s.vy * dt / 16 + H + s.s) % (H + s.s * 2) - s.s; s.r += s.vr * dt;
          c.save(); c.translate(s.x, s.y); c.rotate(s.r); c.fillStyle = rgba(s.col, 0.2); c.strokeStyle = rgba(s.col, 0.5); c.lineWidth = 1.4 * d;
          c.beginPath();
          if (s.k === 0) c.arc(0, 0, s.s / 2, 0, TAU);
          else if (s.k === 1) c.rect(-s.s / 2, -s.s / 2, s.s, s.s);
          else if (s.k === 2) { c.moveTo(0, -s.s / 2); c.lineTo(s.s / 2, s.s / 2); c.lineTo(-s.s / 2, s.s / 2); c.closePath(); }
          else c.arc(0, 0, s.s / 2, 0, Math.PI);
          c.fill(); if (s.k !== 0) c.stroke();
          c.restore();
        }
      };
    },

    diagonals(c, W, H, d, pal) {
      return (t) => {
        c.save(); c.translate(W / 2, H / 2); c.rotate(-0.52);
        const L = Math.hypot(W, H);
        [[pal.c1, 46, -0.28, 0.22], [pal.c2, 14, -0.12, 0.18], [pal.c1, 8, 0.05, 0.3], [pal.accent, 22, 0.24, 0.16]].forEach(([col, w, off, a], i) => {
          const slide = ((t * 0.02 * (i % 2 ? -1 : 1)) % L);
          c.fillStyle = rgba(col, a); c.fillRect(-L + slide, off * H - (w * d) / 2, L * 2, w * d);
        });
        c.restore();
        c.fillStyle = rgba(pal.c1, 0.14); c.beginPath(); c.arc(W * 0.78, H * 0.2, Math.min(W, H) * 0.22, 0, TAU); c.fill();
      };
    },

    waves(c, W, H, d, pal) {
      const r = 26 * d, tileW = r * 2, tileH = r;
      const band = off(Math.ceil(W + tileW * 2), Math.ceil(H * 0.5));
      const o = band.getContext('2d');
      o.lineWidth = 1.3 * d;
      for (let row = 0; row * tileH < band.height + r; row++) {
        for (let x = -tileW; x < band.width + tileW; x += tileW) {
          const cx = x + (row % 2 ? r : 0), cy = row * tileH;
          for (let k = 4; k >= 1; k--) {
            o.fillStyle = k === 4 ? pal.bg1 : 'rgba(0,0,0,0)';
            o.strokeStyle = rgba(k % 2 ? pal.c2 : pal.c1, 0.6);
            o.beginPath(); o.arc(cx, cy, (r * k) / 4, Math.PI, TAU); if (k === 4) o.fill(); o.stroke();
          }
        }
      }
      o.globalCompositeOperation = 'destination-in';
      const g = o.createLinearGradient(0, 0, 0, band.height); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.45, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,.85)');
      o.fillStyle = g; o.fillRect(0, 0, band.width, band.height);
      return (t) => {
        const x = -((t * 0.012 * d) % tileW);
        c.globalAlpha *= 0.5; c.drawImage(band, x, H - band.height); c.globalAlpha /= 0.5;
      };
    },

    papel(c, W, H, d, pal, rng) {
      const colors = [pal.c1, pal.c2, pal.accent, '#ffffff', '#7fd1ff'];
      const fw = 54 * d, fh = 70 * d;
      const designs = colors.map((col, i) => {
        const f = off(Math.ceil(fw), Math.ceil(fh)); const o = f.getContext('2d');
        o.fillStyle = col; o.beginPath(); o.moveTo(0, 0); o.lineTo(fw, 0); o.lineTo(fw, fh * 0.82);
        for (let k = 6; k >= 0; k--) o.lineTo((fw * k) / 6, fh * (k % 2 ? 0.82 : 1));
        o.closePath(); o.fill();
        o.globalCompositeOperation = 'destination-out';
        const m = i % 3;
        for (let y = fh * 0.2; y < fh * 0.75; y += fh * 0.18) for (let x = fw * 0.2; x < fw * 0.9; x += fw * 0.3) {
          o.beginPath();
          if (m === 0) o.arc(x, y, 3.6 * d, 0, TAU);
          else if (m === 1) { o.moveTo(x, y - 5 * d); o.lineTo(x + 5 * d, y); o.lineTo(x, y + 5 * d); o.lineTo(x - 5 * d, y); }
          else o.rect(x - 3 * d, y - 3 * d, 6 * d, 6 * d);
          o.fill();
        }
        o.beginPath(); o.arc(fw / 2, fh * 0.5, 9 * d, 0, TAU); o.fill();
        return f;
      });
      const rows = [{ y: H * 0.06, sag: 26 * d }, { y: H * 0.17, sag: 34 * d }];
      const n = Math.ceil(W / (fw * 1.08)) + 1;
      return (t) => {
        rows.forEach((row, ri) => {
          const yAt = (x) => row.y + Math.sin((x / W) * Math.PI) * row.sag;
          c.strokeStyle = rgba('#ffffff', 0.35); c.lineWidth = d; c.beginPath();
          for (let x = 0; x <= W; x += 10 * d) x ? c.lineTo(x, yAt(x)) : c.moveTo(x, yAt(x));
          c.stroke();
          for (let i = 0; i < n; i++) {
            const x = i * fw * 1.08 + (ri ? fw * 0.54 : 0);
            c.save(); c.translate(x + fw / 2, yAt(x + fw / 2)); c.rotate(Math.sin(t * 0.0016 + i * 0.9 + ri) * 0.08);
            c.globalAlpha *= ri ? 0.55 : 0.75; c.drawImage(designs[(i + ri * 2) % designs.length], -fw / 2, 0); c.restore();
          }
        });
      };
    },

    halftone(c, W, H, d, pal) {
      const step = 15 * d;
      return (t) => {
        c.fillStyle = rgba(pal.c2, 0.22); c.beginPath();
        const cx = W, cy = 0, R = Math.hypot(W, H) * 0.75;
        for (let y = step / 2; y < H; y += step) for (let x = step / 2; x < W; x += step) {
          const fall = 1 - Math.hypot(x - cx, y - cy) / R; if (fall <= 0) continue;
          const wv = 0.5 + 0.5 * Math.sin(x * 0.012 / d + t * 0.0012) * Math.cos(y * 0.01 / d - t * 0.0009);
          const r = step * 0.46 * fall * (0.35 + 0.65 * wv);
          if (r > 0.6) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); }
        }
        c.fill();
      };
    },

    stripes(c, W, H, d, pal) {
      return (t) => {
        const R = Math.hypot(W, H);
        c.lineWidth = 3 * d;
        for (let set = 0; set < 2; set++) {
          const cx = W * (0.5 + 0.18 * Math.sin(t * 0.0003 + set * 2)), cy = H * (0.45 + 0.12 * Math.cos(t * 0.00025 + set));
          c.strokeStyle = rgba(set ? pal.c1 : pal.c2, 0.1);
          c.beginPath();
          for (let r = 10 * d; r < R; r += 10 * d) { c.moveTo(cx + r, cy); c.arc(cx, cy, r, 0, TAU); }
          c.stroke();
        }
      };
    },

    grid(c, W, H, d, pal) {
      const hz = H * 0.64;
      const sun = off(Math.ceil(W * 0.6), Math.ceil(W * 0.6));
      const o = sun.getContext('2d'), sr = sun.width / 2;
      const g = o.createLinearGradient(0, 0, 0, sun.height); g.addColorStop(0, pal.accent); g.addColorStop(1, pal.c1);
      o.fillStyle = g; o.beginPath(); o.arc(sr, sr, sr, 0, TAU); o.fill();
      o.globalCompositeOperation = 'destination-out';
      for (let k = 0; k < 7; k++) { const y = sr + k * sr * 0.14 + 4; o.fillRect(0, y, sun.width, 2 + k * 1.6 * d); }
      return (t) => {
        c.globalAlpha *= 0.55; c.drawImage(sun, W / 2 - sr, hz - sr * 1.15); c.globalAlpha /= 0.55;
        c.fillStyle = rgba(pal.bg0, 0.75); c.fillRect(0, hz, W, H - hz);
        c.strokeStyle = rgba(pal.c2, 0.45); c.lineWidth = 1.2 * d; c.beginPath();
        const z = (t * 0.0006) % 1;
        for (let i = 0; i < 18; i++) { const p = (i + z) / 18, y = hz + (H - hz) * p * p; c.moveTo(0, y); c.lineTo(W, y); }
        for (let i = -14; i <= 14; i++) { c.moveTo(W / 2 + i * 6 * d, hz); c.lineTo(W / 2 + i * W * 0.16, H); }
        c.stroke();
      };
    },

    swiss(c, W, H, d, pal) {
      const day = String(new Date().getDate()).padStart(2, '0');
      return (t) => {
        c.strokeStyle = rgba(pal.c1, 0.07); c.lineWidth = d; c.beginPath();
        for (let i = 1; i < 6; i++) { c.moveTo((W * i) / 6, 0); c.lineTo((W * i) / 6, H); }
        for (let i = 1; i < 12; i++) { c.moveTo(0, (H * i) / 12); c.lineTo(W, (H * i) / 12); }
        c.stroke();
        c.fillStyle = rgba(pal.accent, 0.55); c.fillRect(0, H * (8 / 12), (W * 2) / 6 + Math.sin(t * 0.0006) * 6 * d, H / 12);
        c.fillStyle = rgba(pal.c1, 0.08); c.font = `800 ${W * 0.62}px ${F.sans}`; c.textBaseline = 'top';
        c.fillText(day, -W * 0.04, H * 0.08);
      };
    },

    andean(c, W, H, d) {
      const u = 8 * d, tile = off(u * 8, u * 8), o = tile.getContext('2d');
      const cols = ['#d9412b', '#f2b134', '#2b8c84', '#e8d5b0'];
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const dist = Math.abs(x - 3.5) + Math.abs(y - 3.5);
        o.fillStyle = cols[Math.floor(dist) % cols.length];
        o.fillRect(x * u, y * u, u, u);
      }
      const pat = c.createPattern(tile, 'repeat');
      return (t) => {
        const off1 = (t * 0.02 * d) % (u * 8), bh = u * 8;
        c.save(); c.globalAlpha *= 0.42; c.fillStyle = pat;
        c.translate(off1, 0); c.fillRect(-u * 8, 0, W + u * 16, bh);
        c.translate(-off1 * 2, H - bh); c.fillRect(-u * 8, 0, W + u * 16, bh);
        c.restore();
      };
    },

    stars(c, W, H, d, pal) {
      const s = 64 * d, tile = off(s, s), o = tile.getContext('2d');
      o.strokeStyle = rgba(pal.c2, 0.9); o.lineWidth = 1.2 * d;
      const star = (cx, cy, r) => { for (const rot of [0, Math.PI / 4]) { o.save(); o.translate(cx, cy); o.rotate(rot); o.strokeRect(-r, -r, r * 2, r * 2); o.restore(); } };
      star(s / 2, s / 2, s * 0.22); [[0, 0], [s, 0], [0, s], [s, s]].forEach(([x, y]) => star(x, y, s * 0.22));
      o.beginPath(); o.moveTo(0, s / 2); o.lineTo(s, s / 2); o.moveTo(s / 2, 0); o.lineTo(s / 2, s); o.stroke();
      const pat = c.createPattern(tile, 'repeat');
      return (t) => {
        c.save(); c.globalAlpha *= 0.14; c.fillStyle = pat;
        const k = (t * 0.008 * d) % s; c.translate(k, k * 0.5); c.fillRect(-s, -s, W + s * 2, H + s * 2); c.restore();
      };
    },

    enso(c, W, H, d, pal) {
      return (t) => {
        const cyc = (t % 14000) / 14000, prog = Math.min(1, cyc * 1.6), fade = cyc > 0.85 ? 1 - (cyc - 0.85) / 0.15 : 1;
        const cx = W * 0.5, cy = H * 0.36, r = Math.min(W, H) * 0.28, a0 = -Math.PI * 0.4;
        c.lineCap = 'round';
        for (let i = 0; i < 40 * prog; i++) {
          const a = a0 + (i / 40) * TAU * 0.93, w = (1 - i / 44) * 14 * d + 2 * d;
          c.strokeStyle = rgba(pal.c1, 0.32 * fade); c.lineWidth = w;
          c.beginPath(); c.arc(cx, cy, r + Math.sin(i * 1.7) * 1.5 * d, a, a + 0.18); c.stroke();
        }
        c.fillStyle = rgba(pal.accent, 0.5 * fade); c.fillRect(W * 0.82, H * 0.62, 12 * d, 12 * d); // sello
      };
    },
  };

  /** Capa de estilo: dibuja el motivo de la lente encima de la escena. */
  class StyleLayer {
    constructor(canvas) { this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.draw = null; }
    set(motifId, pal, rng, W, H, d) {
      this.canvas.width = W; this.canvas.height = H; this.W = W; this.H = H;
      const make = MOTIFS[motifId] || MOTIFS.none;
      this.draw = make(this.ctx, W, H, d, pal, rng);
      this.ctx.clearRect(0, 0, W, H);
      this.canvas.style.display = this.draw ? 'block' : 'none';
    }
    frame(t, dt, intensity) {
      if (!this.draw) return;
      this.ctx.clearRect(0, 0, this.W, this.H);
      this.ctx.globalAlpha = clamp(intensity, 0.2, 1);
      this.draw(t, dt);
      this.ctx.globalAlpha = 1;
    }
  }

  A.Styles = { LENSES, BY_ID, FONTS: F, choose, applyPalette, MOTIFS, StyleLayer };
})(window.AURA);
