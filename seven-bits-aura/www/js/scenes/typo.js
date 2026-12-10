/* Escena «Tipografía Viva»: miles de partículas con física de resorte que se ensamblan
 * en la hora, la ciudad, la palabra del ánimo y la firma Seven·Bits. El dedo las dispersa. */
(function (A) {
  'use strict';
  const { rgba, TAU } = A.util;

  A.Scenes.register('typo', {
    kind: '2d',
    create(canvas, env) {
      const ctx = canvas.getContext('2d', { alpha: false });
      const P = env.params, pal = env.palette;
      const colors = [pal.c1, pal.c2, pal.accent];
      let W, H, dpr, n = 0, x, y, vx, vy, tx, ty, has, seed, buckets;
      let wordIdx = 0, nextSwap = 0, gap;

      function sampleWord(word) {
        const off = document.createElement('canvas');
        const ow = Math.ceil(W / gap), oh = Math.ceil(H / gap);
        off.width = ow; off.height = oh;
        const o = off.getContext('2d');
        let size = Math.min(ow / (word.length * 0.66), oh * 0.24);
        o.font = `${env.font ? env.font.weight : 900} ${size}px ${env.font ? env.font.family : 'system-ui, sans-serif'}`;
        o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillStyle = '#fff';
        o.fillText(word, ow / 2, oh * 0.44);
        const d = o.getImageData(0, 0, ow, oh).data, pts = [];
        for (let j = 0; j < oh; j++) for (let i = 0; i < ow; i++) if (d[(j * ow + i) * 4 + 3] > 128) pts.push(i * gap + gap / 2, j * gap + gap / 2);
        return pts;
      }

      function assign() {
        const word = wordIdx === 0 ? env.clock() : env.words[wordIdx % env.words.length];
        const pts = sampleWord(word);
        const m = pts.length / 2;
        // reparto aleatorio para que la transición se sienta orgánica
        const order = Array.from({ length: n }, (_, i) => i).sort(() => Math.random() - 0.5);
        for (let k = 0; k < n; k++) {
          const i = order[k];
          if (k < m) { tx[i] = pts[k * 2]; ty[i] = pts[k * 2 + 1]; has[i] = 1; }
          else { has[i] = 0; }
        }
      }

      function build() {
        gap = Math.max(3, Math.round(5.2 * dpr / Math.sqrt(env.live.density)));
        n = Math.min(4200, Math.round((W * H) / (dpr * dpr) / 120 * env.live.density));
        x = new Float32Array(n); y = new Float32Array(n); vx = new Float32Array(n); vy = new Float32Array(n);
        tx = new Float32Array(n); ty = new Float32Array(n); has = new Uint8Array(n); seed = new Float32Array(n);
        for (let i = 0; i < n; i++) { x[i] = env.rng.float(0, W); y[i] = env.rng.float(0, H); seed[i] = env.rng.float(0, 1000); }
        buckets = A.Scenes.buckets(n, colors.length);
        assign();
      }

      return {
        resize(w, h, d) { W = w; H = h; dpr = d; build(); },
        rebuild() { build(); },
        frame(t, dt) {
          const live = env.live, k = Math.min(dt / 16.7, 3);
          if (t > nextSwap) { if (nextSwap) { wordIdx = (wordIdx + 1) % env.words.length; assign(); } nextSwap = t + 5200 / Math.max(0.4, P.speed * live.speed); }
          ctx.globalCompositeOperation = 'source-over';
          const g = ctx.createLinearGradient(0, 0, 0, H);
          g.addColorStop(0, rgba(pal.bg1, 0.35)); g.addColorStop(1, rgba(pal.bg0, 0.35));
          ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
          ctx.globalCompositeOperation = 'lighter';

          const spring = (0.012 + P.bounce * 0.01) * P.speed * live.speed;
          const damp = 0.86 + P.bounce * 0.06;
          const ptr = env.pointer, R = 110 * dpr, R2 = R * R;
          const s = 1.6 * dpr;
          for (let b = 0; b < buckets.length; b++) {
            const list = buckets[b];
            ctx.fillStyle = rgba(colors[b], 0.75 * live.intensity * P.glow);
            for (let jj = 0; jj < list.length; jj++) {
              const i = list[jj];
              let ax, ay;
              if (has[i]) { ax = (tx[i] - x[i]) * spring; ay = (ty[i] - y[i]) * spring; }
              else {
                const a = env.noise(x[i] * 0.002 / dpr, y[i] * 0.002 / dpr, t * 0.00005 + seed[i] * 0.001) * TAU * 2;
                ax = Math.cos(a) * 0.05 * dpr + P.wind.x * P.wind.strength * 0.03 * dpr;
                ay = Math.sin(a) * 0.05 * dpr + P.wind.y * P.wind.strength * 0.03 * dpr;
              }
              if (ptr.active) {
                const dx = x[i] - ptr.x, dy = y[i] - ptr.y, d2 = dx * dx + dy * dy;
                if (d2 < R2 && d2 > 1) { const f = (1 - d2 / R2) * 2.2 * dpr / Math.sqrt(d2); ax += dx * f; ay += dy * f; }
              }
              vx[i] = (vx[i] + ax * k) * damp; vy[i] = (vy[i] + ay * k) * damp;
              x[i] += vx[i] * k; y[i] += vy[i] * k;
              if (!has[i]) { if (x[i] < 0) x[i] += W; else if (x[i] > W) x[i] -= W; if (y[i] < 0) y[i] += H; else if (y[i] > H) y[i] -= H; }
              const sz = has[i] ? s : s * 0.6;
              ctx.fillRect(x[i], y[i], sz, sz);
            }
          }
        },
        dispose() {},
      };
    },
  });
})(window.AURA);
