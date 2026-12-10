/* Escena «Corrientes»: campo de flujo con ruido + viento real.
 * Las partículas dejan estelas aditivas; el dedo crea un vórtice. */
(function (A) {
  'use strict';
  const { TAU, rgba } = A.util;

  A.Scenes.register('flow', {
    kind: '2d',
    create(canvas, env) {
      const ctx = canvas.getContext('2d', { alpha: false });
      const P = env.params, pal = env.palette;
      const colors = [pal.c1, pal.c2, pal.accent, pal.c1];
      let W = 0, H = 0, dpr = 1, n = 0;
      let px, py, life, buckets;

      function spawn(i) {
        px[i] = env.rng.float(0, W); py[i] = env.rng.float(0, H);
        life[i] = env.rng.float(60, 260);
      }
      function build() {
        n = Math.min(5200, Math.round((W * H) / (dpr * dpr) / 230 * P.density * env.live.density));
        px = new Float32Array(n); py = new Float32Array(n); life = new Float32Array(n);
        for (let i = 0; i < n; i++) spawn(i);
        buckets = A.Scenes.buckets(n, colors.length);
        ctx.fillStyle = pal.bg0; ctx.fillRect(0, 0, W, H);
      }

      return {
        resize(w, h, d) { W = w; H = h; dpr = d; build(); },
        rebuild() { build(); },
        frame(t, dt) {
          const live = env.live, spd = P.speed * live.speed;
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = rgba(pal.bg0, 0.075);
          ctx.fillRect(0, 0, W, H);
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineWidth = 1.1 * dpr;
          ctx.lineCap = 'round';

          const scale = 0.0016 / dpr, z = t * 0.00006 * spd;
          const wx = P.wind.x * P.wind.strength * 1.6, wy = P.wind.y * P.wind.strength * 1.6;
          const step = 1.7 * dpr * spd * Math.min(dt / 16.7, 3);
          const ptr = env.pointer, pr2 = (140 * dpr) ** 2;
          const turb = P.turbulence * 2.2;

          for (let b = 0; b < buckets.length; b++) {
            const list = buckets[b];
            ctx.strokeStyle = rgba(colors[b], 0.22 * P.glow * live.intensity);
            ctx.beginPath();
            for (let j = 0; j < list.length; j++) {
              const i = list[j];
              const x = px[i], y = py[i];
              const a = env.noise(x * scale, y * scale, z) * TAU * turb;
              let vx = Math.cos(a) + wx, vy = Math.sin(a) + wy;
              if (ptr.active) {
                const dx = x - ptr.x, dy = y - ptr.y, d2 = dx * dx + dy * dy;
                if (d2 < pr2) { const f = 1 - d2 / pr2; vx += (-dy / 60 / dpr) * f * 3; vy += (dx / 60 / dpr) * f * 3; }
              }
              const nx = x + vx * step, ny = y + vy * step;
              ctx.moveTo(x, y); ctx.lineTo(nx, ny);
              px[i] = nx; py[i] = ny;
              if (--life[i] < 0 || nx < -5 || ny < -5 || nx > W + 5 || ny > H + 5) spawn(i);
            }
            ctx.stroke();
          }
        },
        dispose() {},
      };
    },
  });
})(window.AURA);
