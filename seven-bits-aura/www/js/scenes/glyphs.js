/* Escena «Código Vivo»: lluvia de glifos donde los caracteres brillantes
 * esculpen la hora y la ciudad. Mezcla hexadecimal, símbolos matemáticos y las letras del lugar. */
(function (A) {
  'use strict';
  const { rgba } = A.util;

  A.Scenes.register('glyphs', {
    kind: '2d',
    create(canvas, env) {
      const ctx = canvas.getContext('2d', { alpha: false });
      const P = env.params, pal = env.palette;
      const place = (env.words[1] || '').replace(/[^A-ZÁÉÍÓÚÑ]/g, '');
      const CHARS = ('0123456789ABCDEF' + 'λΣΩΔ◇◆⟡※+×=<>/{}[]' + place + 'SEVENBITS').split('');
      let W, H, dpr, cs, cols, rows, drops, mask = [], maskStamp = '', maskChars;
      const rnd = () => CHARS[(Math.random() * CHARS.length) | 0];

      // La hora se esculpe en una rejilla propia, más fina, para que sea legible.
      let ms, mcols, mrows;
      function buildMask() {
        ms = Math.max(5, Math.round(cs * 0.5));
        mcols = Math.ceil(W / ms); mrows = Math.ceil(H / ms);
        const off = document.createElement('canvas');
        off.width = mcols; off.height = mrows;
        const o = off.getContext('2d');
        o.fillStyle = '#fff'; o.textAlign = 'center'; o.textBaseline = 'middle';
        const clock = env.clock();
        const big = Math.min(mcols / (clock.length * 0.6), mrows * 0.2);
        o.font = `800 ${big}px ${env.font ? env.font.family : 'system-ui, sans-serif'}`;
        o.fillText(clock, mcols / 2, mrows * 0.4);
        const city = (env.words[1] || '').slice(0, 14);
        o.font = `800 ${Math.min(mcols / (city.length * 0.72 + 1), big * 0.36)}px system-ui, sans-serif`;
        o.fillText(city, mcols / 2, mrows * 0.4 + big * 0.78);
        const data = o.getImageData(0, 0, mcols, mrows).data;
        mask = [];
        for (let r = 0; r < mrows; r++) for (let c = 0; c < mcols; c++) if (data[(r * mcols + c) * 4 + 3] > 100) mask.push(r * mcols + c);
        maskChars = mask.map(rnd);
        maskStamp = clock;
      }

      function build() {
        cs = Math.round(17 * dpr / Math.sqrt(Math.max(0.6, env.live.density)));
        cols = Math.ceil(W / cs); rows = Math.ceil(H / cs);
        drops = Array.from({ length: cols }, () => ({
          y: env.rng.float(-rows, rows), v: env.rng.float(0.18, 0.55), len: env.rng.int(8, 28),
        }));
        buildMask();
        ctx.fillStyle = pal.bg0; ctx.fillRect(0, 0, W, H);
      }

      return {
        resize(w, h, d) { W = w; H = h; dpr = d; build(); },
        rebuild() { build(); },
        frame(t, dt) {
          if (env.clock() !== maskStamp) buildMask();
          const live = env.live, k = Math.min(dt / 16.7, 3) * P.speed * live.speed;
          const windBoost = 1 + P.wind.y * P.wind.strength * 0.6;
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = rgba(pal.bg0, 0.085);
          ctx.fillRect(0, 0, W, H);
          ctx.font = `600 ${cs * 0.82}px ui-monospace, Menlo, monospace`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

          // Lluvia
          for (let c = 0; c < cols; c++) {
            const d = drops[c];
            d.y += d.v * k * windBoost;
            const r = Math.floor(d.y);
            if (r >= 0 && r < rows) {
              const x = c * cs + cs / 2, y = r * cs + cs / 2;
              ctx.fillStyle = rgba('#ffffff', 0.85 * live.intensity);
              ctx.fillText(rnd(), x, y);
              ctx.fillStyle = rgba(c % 5 === 0 ? pal.c2 : pal.c1, 0.8 * live.intensity);
              ctx.fillText(rnd(), x, y - cs);
            }
            if (d.y - d.len > rows) { d.y = -env.rng.float(0, rows * 0.5); d.v = env.rng.float(0.18, 0.55); }
          }

          // Hora y ciudad esculpidas en glifos
          ctx.globalCompositeOperation = 'lighter';
          const pulse = 0.55 + 0.35 * Math.sin(t * 0.0018);
          ctx.font = `700 ${ms * 0.95}px ui-monospace, Menlo, monospace`;
          ctx.fillStyle = rgba(pal.accent, 0.42 * pulse * P.glow * live.intensity);
          for (let i = 0; i < mask.length; i++) {
            if (Math.random() < 0.04) maskChars[i] = rnd();
            const cell = mask[i], r = (cell / mcols) | 0, c = cell - r * mcols;
            ctx.fillText(maskChars[i], c * ms + ms / 2, r * ms + ms / 2);
          }
          // Destello del dedo: revela glifos
          const p = env.pointer;
          if (p.active) {
            const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 120 * dpr);
            g.addColorStop(0, rgba(pal.c2, 0.25)); g.addColorStop(1, rgba(pal.c2, 0));
            ctx.fillStyle = g; ctx.fillRect(p.x - 120 * dpr, p.y - 120 * dpr, 240 * dpr, 240 * dpr);
          }
        },
        dispose() {},
      };
    },
  });
})(window.AURA);
