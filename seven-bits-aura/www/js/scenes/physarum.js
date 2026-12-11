/* Escena «Micelio» (2D): Physarum polycephalum, el moho que resuelve laberintos.
 * Decenas de miles de agentes siguen UNA regla: huelen el rastro a la izquierda, al frente y a la
 * derecha, giran hacia el más fuerte, avanzan y dejan rastro. El rastro se difunde y se evapora.
 * De eso EMERGE una red de venas que conecta las fuentes de alimento por caminos casi óptimos.
 * El ADN del día fija la anatomía: humedad → cuánto dura el rastro (venas gruesas o finas),
 * nubes y aridez → ángulo de los sensores (red celular o filamentos largos), calor → velocidad,
 * viento → deriva. Las fuentes de alimento están en una espiral de Fibonacci; tu dedo es comida nueva
 * y la red se reorganiza para alcanzarla. Inclinar el teléfono hace que la colonia "corra cuesta abajo". */
(function (A) {
  'use strict';
  const lerp = (a, b, t) => a + (b - a) * t;
  const DEG = Math.PI / 180;

  A.Scenes.register('physarum', {
    kind: '2d',
    sensor: 'gravity', ownStyle: true,
    controls: [
      { key: 'gravity', label: 'Gravedad del giroscopio', min: 0, max: 2, step: 0.05, def: 1 },
      { key: 'evap', label: 'Evaporación del rastro', min: 0.5, max: 1.5, step: 0.05, def: 1 },
      { key: 'glow', label: 'Resplandor', min: 0, max: 2, step: 0.05, def: 1 },
    ],
    dna(g) {
      const sa = lerp(50, 70, g.nubes * 0.5 + (1 - g.humedad) * 0.5);
      return [
        `ADN · regla: oler a ±${sa.toFixed(0)}°, girar hacia el rastro más fuerte, avanzar, dejar rastro`,
        `ADN · humedad ${A.Genome.pct(g.humedad)} → rastro ${g.humedad > 0.6 ? 'persistente: venas gruesas' : 'efímero: filamentos finos'} · calor ${A.Genome.pct(g.calor)} → velocidad`,
        `ADN · ${A.Genome.fib(5 + g.pulso * 10)} fuentes de alimento en espiral de Fibonacci; tu dedo es comida nueva`,
      ];
    },
    create(canvas, env) {
      const ctx = canvas.getContext('2d');
      const g = env.genome, pal = env.palette, cfg = env.cfg, rng = env.rng.fork('physarum');
      // rangos estables del modelo de Jones (2010); el ADN se mueve dentro de ellos
      // barrido de parámetros: SA amplio + RA ≈ SA/2 + SO corto + colonia densa = red reticulada estable
      const SA = lerp(50, 70, g.nubes * 0.5 + (1 - g.humedad) * 0.5) * DEG;
      const RA = SA * lerp(0.4, 0.6, g.pulso);
      const SO = lerp(4, 6, 1 - g.viento);
      const SPEED = lerp(1, 1.25, g.calor);
      const DECAY = lerp(0.94, 0.97, g.humedad);
      const MIX = lerp(0.18, 0.3, g.humedad);             // cuánto se difunde: poco = venas finas y nítidas
      const WIND = { x: Math.sin(g.windDir) * g.viento * 0.05, y: -Math.cos(g.windDir) * g.viento * 0.05 };
      let expo = 1, W = 1, H = 1, gw = 1, gh = 1, cell = 1, trail, next, ax, ay, ah, N = 0, small, sctx, img, lut, bloom, bctx, food = [];

      function buildLut() {
        const stops = [[0, pal.bg0], [0.18, pal.bg1], [0.5, pal.c1], [0.8, pal.c2], [1, pal.accent]].map(([p, h]) => [p, A.util.hexToRgb(h)]);
        lut = new Uint8ClampedArray(256 * 3);
        for (let i = 0; i < 256; i++) {
          const t = i / 255; let k = 0; while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
          const [p0, c0] = stops[k], [p1, c1] = stops[k + 1], u = (t - p0) / (p1 - p0);
          for (let j = 0; j < 3; j++) lut[i * 3 + j] = c0[j] + (c1[j] - c0[j]) * u + (t > 0.92 ? (t - 0.92) * 600 : 0);
        }
      }

      function setup() {
        cell = Math.max(2, Math.round(Math.sqrt((W * H) / (150000 * Math.min(1.4, Math.max(0.6, env.live.density))))));
        gw = Math.ceil(W / cell); gh = Math.ceil(H / cell);
        trail = new Float32Array(gw * gh); next = new Float32Array(gw * gh);
        N = Math.round(gw * gh * lerp(0.45, 0.6, g.pulso));
        ax = new Float32Array(N); ay = new Float32Array(N); ah = new Float32Array(N);
        // la colonia nace repartida por toda la pantalla con rumbos al azar; la comida se centra en la sección áurea
        const cx = gw * (g.azar > 0.5 ? 0.618 : 0.382), cy = gh * 0.42;
        for (let i = 0; i < N; i++) {
          ax[i] = rng.float(2, gw - 3); ay[i] = rng.float(2, gh - 3); ah[i] = rng.float(0, Math.PI * 2);
        }
        // fuentes de alimento en filotaxis (ángulo de oro)
        const F = A.Genome.fib(5 + g.pulso * 10), R = Math.min(gw, gh) * 0.46;
        food = Array.from({ length: F }, (_, k) => {
          const a = (k + 1) * A.Genome.GOLDEN_ANGLE + g.azar * 6.28, r = R * Math.sqrt((k + 1) / F);
          return { x: Math.min(gw - 4, Math.max(4, cx + Math.cos(a) * r * 1.2)), y: Math.min(gh - 4, Math.max(4, cy + Math.sin(a) * r * 1.9)) };
        });
        small = document.createElement('canvas'); small.width = gw; small.height = gh;
        sctx = small.getContext('2d'); img = sctx.createImageData(gw, gh);
        bloom = document.createElement('canvas'); bloom.width = Math.ceil(gw / 4); bloom.height = Math.ceil(gh / 4);
        bctx = bloom.getContext('2d');
        buildLut();
      }

      const sense = (x, y) => {
        let xi = x | 0, yi = y | 0;                       // mundo toroidal: sin bordes que atrapen venas
        if (xi < 0) xi += gw; else if (xi >= gw) xi -= gw;
        if (yi < 0) yi += gh; else if (yi >= gh) yi -= gh;
        return trail[yi * gw + xi];
      };

      function step(k) {
        // la inclinación solo actúa con un giroscopio real y como sesgo suave: un empuje común a todos
        // los agentes los alinea y destruye la red
        const S = env.sensors, gk = S.source === 'gyro' ? 0.12 * cfg.gravity : 0;
        const gx = S.tilt.x * gk, gy = S.tilt.y * gk;
        const sp = SPEED * k * Math.max(0.5, env.params.speed * env.live.speed);
        for (let i = 0; i < N; i++) {
          let h = ah[i];
          const x = ax[i], y = ay[i];
          const F = sense(x + Math.cos(h) * SO, y + Math.sin(h) * SO);
          const L = sense(x + Math.cos(h - SA) * SO, y + Math.sin(h - SA) * SO);
          const R = sense(x + Math.cos(h + SA) * SO, y + Math.sin(h + SA) * SO);
          if (F > L && F > R) { /* sigue recto */ }
          else if (F < L && F < R) h += (rng.next() < 0.5 ? -RA : RA);
          else if (L > R) h -= RA; else if (R > L) h += RA;
          else h += (rng.next() - 0.5) * 0.3;
          let vx = Math.cos(h) * sp + (WIND.x + gx) * k, vy = Math.sin(h) * sp + (WIND.y + gy) * k;
          let nx = x + vx, ny = y + vy;
          if (nx < 0) nx += gw; else if (nx >= gw) nx -= gw;
          if (ny < 0) ny += gh; else if (ny >= gh) ny -= gh;
          h = Math.atan2(vy, vx);
          ax[i] = nx; ay[i] = ny; ah[i] = h;
          trail[(ny | 0) * gw + (nx | 0)] += 1;
        }
        // comida: las fuentes y tu dedo
        const p = env.pointer;
        const feed = (fx, fy, amt) => { const xi = fx | 0, yi = fy | 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const X = xi + dx, Y = yi + dy; if (X >= 0 && Y >= 0 && X < gw && Y < gh) trail[Y * gw + X] += amt; } };
        for (const f of food) feed(f.x, f.y, 0.35 * k);
        if (p.active) feed(p.x / cell, p.y / cell, 2.5 * k);
        // difusión 3×3 + evaporación
        const dec = Math.pow(DECAY, k * cfg.evap);
        for (let y = 0; y < gh; y++) {
          const o = y * gw, up = (y === 0 ? gh - 1 : y - 1) * gw, dn = (y === gh - 1 ? 0 : y + 1) * gw;
          for (let x = 0; x < gw; x++) {
            const xl = x === 0 ? gw - 1 : x - 1, xr = x === gw - 1 ? 0 : x + 1, c = trail[o + x];
            const blur = (trail[up + xl] + trail[up + x] + trail[up + xr] + trail[o + xl] + c + trail[o + xr] + trail[dn + xl] + trail[dn + x] + trail[dn + xr]) / 9;
            next[o + x] = (c + (blur - c) * MIX) * dec;
          }
        }
        const t = trail; trail = next; next = t;
      }

      function render() {
        const d = img.data, n = gw * gh;
        // exposición automática: la red se ve igual de nítida con 5 000 o 50 000 agentes
        let sum = 0; for (let i = 0; i < n; i += 7) sum += trail[i];
        const mean = sum / (n / 7) + 1e-4;
        expo += (1 / (mean * 2.2) - expo) * 0.08;
        for (let i = 0; i < n; i++) {
          const v = trail[i] * expo, idx = Math.min(255, Math.pow(1 - Math.exp(-v), 2.4) * 255) | 0, o = i * 4, l = idx * 3;
          d[o] = lut[l]; d[o + 1] = lut[l + 1]; d[o + 2] = lut[l + 2]; d[o + 3] = 255;
        }
        sctx.putImageData(img, 0, 0);
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        ctx.drawImage(small, 0, 0, W, H);
        if (cfg.glow > 0.02) {                                   // resplandor barato: copia reducida y aditiva
          bctx.imageSmoothingEnabled = true; bctx.drawImage(small, 0, 0, bloom.width, bloom.height);
          ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.18 * cfg.glow * (0.6 + (1 - g.luz) * 0.6);
          ctx.drawImage(bloom, 0, 0, W, H);
          ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        }
      }

      return {
        resize(w, h) { W = w; H = h; setup(); },
        rebuild() { setup(); },
        frame(_t, dt) {
          const k = Math.min(dt, 50) / 16.7;
          step(Math.min(k, 1.5));
          render();
        },
        dispose() { trail = next = ax = ay = ah = null; },
      };
    },
  });
})(window.AURA);
