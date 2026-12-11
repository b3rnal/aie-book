/* Escena «Fibonacci» (2D): filotaxis viva.
 * Una sola regla, la de los girasoles: la semilla n está en ángulo n·137,508° y radio c·√n.
 * El ADN del día la deforma como lo haría el entorno real:
 *   - viento y tormenta desvían el ángulo de oro → la flor perfecta se abre en brazos de galaxia
 *   - la luz del día abre los pétalos; la luna enciende las semillas de noche
 *   - el número de semillas es siempre un número de Fibonacci; el color revela sus espirales (parástiquias)
 *   - otoño y viento sueltan las semillas exteriores, que caen hacia donde inclinas el teléfono
 * Composición: flor principal en la sección áurea, dos flores secundarias recortadas por el borde. */
(function (A) {
  'use strict';
  const { TAU } = A.util;

  function vivid(hex, k = 1) { const c = A.util.hexToRgb(hex), m = Math.max(...c, 1); return c.map((v) => Math.round(Math.min(255, v / m * 255 * k))); }
  const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

  A.Scenes.register('phyllo', {
    kind: '2d',
    sensor: 'orbit', ownStyle: true,
    controls: [
      { key: 'tilt', label: 'Inclinación 3D con el giroscopio', min: 0, max: 2, step: 0.05, def: 1 },
      { key: 'breath', label: 'Respiración de las espirales', min: 0, max: 2, step: 0.05, def: 1 },
      { key: 'chaos', label: 'Desvío del ángulo de oro (×)', min: 0, max: 3, step: 0.05, def: 1 },
    ],
    dna(g) {
      const dev = (g.viento * 1.1 + g.lluvia * 0.7) * (g.azar > 0.5 ? 1 : -1);
      return [
        `ADN · regla: semilla n en ángulo n×137,508°${Math.abs(dev) > 0.05 ? ` ${dev > 0 ? '+' : '−'} ${Math.abs(dev).toFixed(2)}° por el viento` : ' (flor perfecta: hoy no hay viento)'}`,
        `ADN · luz ${A.Genome.pct(g.luz)} → pétalos ${g.luz > 0.15 ? 'abiertos' : 'cerrados'} · luna ${A.Genome.pct(g.luna)} → brillo nocturno`,
        `ADN · ${g.season}: ${g.season === 'otoño' || g.viento > 0.45 ? 'las semillas exteriores se sueltan y caen con la gravedad' : 'el disco crece y respira'}`,
      ];
    },
    create(canvas, env) {
      const ctx = canvas.getContext('2d');
      const g = env.genome, pal = env.palette, cfg = env.cfg, rng = env.rng.fork('phyllo');
      const inks = [vivid(pal.c1, 0.95), vivid(pal.c2, 0.9)], acc = vivid(pal.accent, 1);
      const GA = A.Genome.GOLDEN_ANGLE, PHI = A.Genome.PHI;
      const devDeg = (g.viento * 1.1 + g.lluvia * 0.7) * (g.azar > 0.5 ? 1 : -1);
      const night = 1 - g.luz;
      const shed = g.season === 'otoño' || g.viento > 0.45;
      let W = 1, H = 1, D = 1, flowers = [], bg = null, t = 0, falling = [], ptr = { x: 0, y: 0, k: 0 };

      function layout() {
        const side = g.azar > 0.5 ? 1 : -1;               // el ADN decide hacia qué lado se compone
        const cx = W * (0.5 + side * (0.5 - 1 / PHI) * 0.35);
        const N0 = A.Genome.fib(600 + g.pulso * 1200 + env.live.density * 300);
        const mk = (x, y, R, N, depth, dir) => {
          const c = R / Math.sqrt(N);
          return { x, y, R, N, c, depth, dir, grown: 0, rot: rng.float(0, TAU), m: A.Genome.fib(Math.sqrt(N) * 1.05) };
        };
        flowers = [
          mk(cx, H * (1 - 1 / PHI), Math.min(W, H) * 0.47, N0, 1, side),
          mk(W * (side > 0 ? 0.06 : 0.94), H * 0.9, Math.min(W, H) * 0.42, A.Genome.fib(N0 / PHI), 1.6, -side),
          mk(W * (side > 0 ? 0.95 : 0.05), H * 0.1, Math.min(W, H) * 0.26, A.Genome.fib(N0 / (PHI * PHI)), 0.6, side),
        ];
        // fondo: papel con viñeta y la espiral áurea apenas visible
        bg = document.createElement('canvas'); bg.width = W; bg.height = H;
        const b = bg.getContext('2d'), f = flowers[0];
        const gr = b.createRadialGradient(f.x, f.y, 0, f.x, f.y, Math.max(W, H) * 0.9);
        gr.addColorStop(0, pal.bg1); gr.addColorStop(1, pal.bg0);
        b.fillStyle = gr; b.fillRect(0, 0, W, H);
        b.strokeStyle = css(acc, 0.07); b.lineWidth = D; b.beginPath();
        for (let a = -TAU * 2; a < TAU * 3.2; a += 0.02) {
          const r = f.R * 0.9 * Math.pow(PHI, (2 * a) / Math.PI) / 8;
          const x = f.x + side * Math.cos(a) * r, y = f.y + Math.sin(a) * r;
          a === -TAU * 2 ? b.moveTo(x, y) : b.lineTo(x, y);
        }
        b.stroke();
      }

      function drawFlower(f, dt) {
        const S = env.sensors, k = cfg.tilt;
        if (f.grown < f.N) f.grown = Math.min(f.N, f.grown + f.N * dt / 5200 * Math.max(0.5, env.params.speed));
        f.rot += f.dir * dt / 1000 * 0.02 * env.params.speed * env.live.speed;
        const n = Math.floor(f.grown);
        const div = GA + devDeg * cfg.chaos * Math.PI / 180;
        // inclinación 3D del disco + parallax por profundidad
        const ax = -S.tilt.y * 0.55 * k, ay = S.tilt.x * 0.55 * k;
        const cX = Math.cos(ay), sX = Math.sin(ay), cY = Math.cos(ax), sY = Math.sin(ax);
        const ox = f.x - S.tilt.x * 28 * D * f.depth * k, oy = f.y - S.tilt.y * 28 * D * f.depth * k;
        const wave = (TAU / f.m), br = 0.22 * cfg.breath;
        const paths = [new Path2D(), new Path2D(), new Path2D()];
        const glow = new Path2D();
        for (let i = 1; i < n; i++) {
          const a = i * div + f.rot, r = f.c * Math.sqrt(i);
          let x = Math.cos(a) * r, y = Math.sin(a) * r;
          // empuje del dedo
          if (ptr.k > 0.01) {
            const dx = ox + x - ptr.x, dy = oy + y - ptr.y, d2 = dx * dx + dy * dy, rr = (90 * D) ** 2;
            if (d2 < rr) { const p = (1 - d2 / rr) * ptr.k * 26 * D / Math.sqrt(d2 + 1); x += dx * p; y += dy * p; }
          }
          // rotación 3D (Y luego X) y perspectiva
          const x1 = x * cX, z1 = -x * sX;
          const y2 = y * cY - z1 * sY, z2 = y * sY + z1 * cY;
          const s = 1 / (1 + z2 / (f.R * 3.2));
          const px = ox + x1 * s, py = oy + y2 * s;
          if (px < -40 || px > W + 40 || py < -40 || py > H + 40) continue;
          const life = f.grown >= f.N ? 1 : Math.min(1, (f.grown - i) / (f.N * 0.08));   // cada semilla nace pequeña
          const size = f.c * 0.58 * (0.35 + 0.65 * Math.sqrt(i / f.N)) * s * life * (1 + br * Math.sin(i * wave - t * 1.6));
          if (size <= 0.2) continue;
          const fam = i % f.m;                                          // familia de espiral → color
          const bucket = i % 89 === 0 ? 2 : fam < f.m * 0.5 ? 0 : 1;
          paths[bucket].moveTo(px + size, py); paths[bucket].arc(px, py, size, 0, TAU);
          if (night > 0.4 && (i % 13 === 0)) { glow.moveTo(px + size * 3, py); glow.arc(px, py, size * 3, 0, TAU); }
          // otoño / viento: las semillas exteriores se sueltan
          if (shed && i > f.N * 0.9 && falling.length < 260 && rng.next() < 0.0009 * (1 + g.viento * 3) * dt / 16) {
            falling.push({ x: px, y: py, vx: 0, vy: 0, s: size, c: bucket, life: 1 });
          }
        }
        if (night > 0.4) { ctx.fillStyle = css(acc, 0.06 * night * (0.5 + g.luna)); ctx.fill(glow); }
        ctx.fillStyle = css(inks[0], 0.92); ctx.fill(paths[0]);
        ctx.fillStyle = css(inks[1], 0.92); ctx.fill(paths[1]);
        ctx.fillStyle = css(acc, 1); ctx.fill(paths[2]);
        // pétalos: abiertos según la luz del día (o la luna llena de noche)
        const open = Math.max(g.luz, g.luna * 0.6) * Math.min(1, f.grown / f.N);
        if (open > 0.12 && g.season !== 'invierno') {
          const P = A.Genome.fib(f.m * 0.8), rEdge = f.c * Math.sqrt(f.N);
          ctx.fillStyle = css(acc, 0.22 + 0.25 * open);
          for (let j = 0; j < P; j++) {
            const a = j * TAU / P + f.rot * 0.5 + Math.sin(t * 0.7 + j) * 0.03;
            const len = rEdge * (0.32 + 0.1 * Math.sin(j * 2.3)) * open, wd = rEdge * TAU / P * 0.42;
            ctx.save(); ctx.translate(ox + Math.cos(a) * (rEdge + len * 0.45) * cX, oy + Math.sin(a) * (rEdge + len * 0.45) * cY);
            ctx.rotate(a); ctx.beginPath(); ctx.ellipse(0, 0, len * 0.55, wd * 0.5, 0, 0, TAU); ctx.fill(); ctx.restore();
          }
        }
      }

      return {
        resize(w, h, dpr) { W = w; H = h; D = dpr; layout(); },
        frame(_t, dt) {
          t += dt / 1000;
          const p = env.pointer, S = env.sensors;
          if (p.active) { ptr.x = p.x; ptr.y = p.y; ptr.k += (1 - ptr.k) * 0.2; } else ptr.k *= 0.93;
          ctx.drawImage(bg, 0, 0);
          for (let i = flowers.length - 1; i >= 0; i--) drawFlower(flowers[i], dt);
          // semillas que caen siguiendo la gravedad del teléfono y el viento real
          const k = dt / 16, wx = Math.sin(g.windDir) * g.viento * 0.08;
          const cols = [inks[0], inks[1], acc];
          for (let i = falling.length - 1; i >= 0; i--) {
            const s = falling[i];
            s.vx += (S.gravity.x * 0.12 + wx) * k * D; s.vy += S.gravity.y * 0.12 * k * D;
            s.vx *= 0.985; s.vy *= 0.985; s.x += s.vx * k; s.y += s.vy * k; s.life -= 0.002 * k;
            if (s.life <= 0 || s.y > H + 20 || s.x < -20 || s.x > W + 20 || s.y < -20) { falling.splice(i, 1); continue; }
            ctx.fillStyle = css(cols[s.c], 0.9 * s.life); ctx.beginPath(); ctx.arc(s.x, s.y, s.s, 0, TAU); ctx.fill();
          }
        },
        dispose() { flowers = []; falling = []; },
      };
    },
  });
})(window.AURA);
