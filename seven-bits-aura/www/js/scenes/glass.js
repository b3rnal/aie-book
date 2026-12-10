/* Escena «Cristal»: la ventana del clima.
 * Fondo de luces bokeh de la ciudad + la atmósfera real encima:
 *   lluvia → gotas en el vidrio que resbalan · tormenta → relámpagos
 *   nieve → copos con profundidad y escarcha · niebla → bancos de bruma
 *   despejado → rayos de sol (día) o luciérnagas (noche). */
(function (A) {
  'use strict';
  const { rgba, TAU } = A.util;

  A.Scenes.register('glass', {
    kind: '2d',
    create(canvas, env) {
      const ctx = canvas.getContext('2d', { alpha: false });
      const P = env.params, pal = env.palette, R = env.rng;
      const type = P.precip.type, inten = Math.max(P.precip.intensity, 0.35);
      const isNight = P.stars > 0.15;
      let W, H, dpr, bokeh, streaks = [], drops = [], flakes = [], motes = [], fogs = [];
      let flash = 0, bolt = null;

      function softDot(o, x, y, r, col, a) {
        const g = o.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, rgba(col, a)); g.addColorStop(0.55, rgba(col, a * 0.55)); g.addColorStop(1, rgba(col, 0));
        o.fillStyle = g; o.beginPath(); o.arc(x, y, r, 0, TAU); o.fill();
      }

      function build() {
        bokeh = document.createElement('canvas'); bokeh.width = W; bokeh.height = H;
        const o = bokeh.getContext('2d');
        const g = o.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, pal.bg1); g.addColorStop(1, pal.bg0);
        o.fillStyle = g; o.fillRect(0, 0, W, H);
        o.globalCompositeOperation = 'lighter';
        const lights = Math.round(70 * env.live.density);
        for (let i = 0; i < lights; i++) {
          const y = H * (0.35 + Math.pow(R.next(), 0.7) * 0.65);
          softDot(o, R.float(0, W), y, R.float(10, 55) * dpr, R.pick([pal.c1, pal.c2, pal.accent, '#ffd9a0']), R.float(0.06, 0.28));
        }
        const dens = env.live.density;
        streaks = type === 'rain' ? Array.from({ length: Math.round(260 * inten * dens) }, () => ({ x: R.float(0, W), y: R.float(0, H), l: R.float(10, 26) * dpr, v: R.float(14, 24) * dpr })) : [];
        drops = type === 'rain' ? Array.from({ length: Math.round(150 * inten * dens) }, () => newDrop(true)) : [];
        flakes = type === 'snow' ? Array.from({ length: Math.round(320 * inten * dens) }, () => ({ x: R.float(0, W), y: R.float(0, H), z: R.float(0.3, 1), ph: R.float(0, TAU) })) : [];
        fogs = P.fog > 0 ? Array.from({ length: 7 }, () => ({ x: R.float(0, W), y: R.float(H * 0.2, H), r: R.float(0.3, 0.7) * Math.max(W, H), v: R.float(0.1, 0.35) * dpr })) : [];
        motes = type === 'none' ? Array.from({ length: Math.round(90 * dens) }, () => ({ x: R.float(0, W), y: R.float(0, H), ph: R.float(0, TAU), s: R.float(0.5, 1.6) })) : [];
      }

      function newDrop(anywhere) {
        return { x: R.float(0, W), y: anywhere ? R.float(0, H) : R.float(-20, H * 0.3), r: R.float(1.5, 5.5) * dpr, slide: 0, vy: 0 };
      }

      function drawDrop(d) {
        ctx.fillStyle = rgba(pal.bg0, 0.35);
        ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r, d.r * (1 + d.vy * 0.08), 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = rgba('#ffffff', 0.35); ctx.lineWidth = 0.8 * dpr;
        ctx.beginPath(); ctx.arc(d.x, d.y, d.r, Math.PI * 0.9, Math.PI * 1.6); ctx.stroke();
        ctx.fillStyle = rgba('#ffffff', 0.7);
        ctx.fillRect(d.x - d.r * 0.35, d.y - d.r * 0.45, Math.max(1, d.r * 0.3), Math.max(1, d.r * 0.3));
      }

      function makeBolt() {
        const pts = []; let x = R.float(W * 0.2, W * 0.8), y = 0;
        while (y < H * R.float(0.5, 0.8)) { pts.push([x, y]); x += R.float(-40, 40) * dpr; y += R.float(20, 50) * dpr; }
        return pts;
      }

      return {
        resize(w, h, d) { W = w; H = h; dpr = d; build(); },
        rebuild() { build(); },
        frame(t, dt) {
          const k = Math.min(dt / 16.7, 3) * P.speed * env.live.speed, I = env.live.intensity;
          const sway = Math.sin(t * 0.00015) * 6 * dpr;
          ctx.globalCompositeOperation = 'source-over';
          ctx.drawImage(bokeh, sway, 0);
          if (sway > 0) ctx.drawImage(bokeh, sway - W, 0);
          const wx = P.wind.x * (0.3 + P.wind.strength);

          // Lluvia de fondo
          if (streaks.length) {
            ctx.strokeStyle = rgba('#cfe3ff', 0.28 * I); ctx.lineWidth = 1 * dpr; ctx.beginPath();
            for (const s of streaks) {
              s.y += s.v * k; s.x += wx * s.v * 0.4 * k;
              if (s.y > H) { s.y = -s.l; s.x = R.float(-W * 0.2, W * 1.2); }
              ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - wx * s.l * 0.4, s.y - s.l);
            }
            ctx.stroke();
          }
          // Gotas sobre el cristal
          for (let i = 0; i < drops.length; i++) {
            const d = drops[i];
            if (!d.slide && d.r > 4 * dpr && Math.random() < 0.002 * k) d.slide = 1;
            if (d.slide) {
              d.vy = Math.min(d.vy + 0.08 * k, 3.5); d.y += d.vy * dpr * k; d.x += Math.sin(d.y * 0.05) * 0.3 * dpr;
              ctx.strokeStyle = rgba('#ffffff', 0.06); ctx.lineWidth = d.r * 0.8;
              ctx.beginPath(); ctx.moveTo(d.x, d.y - d.r); ctx.lineTo(d.x, d.y - d.r - 30 * dpr); ctx.stroke();
            }
            drawDrop(d);
            if (d.y > H + 10) drops[i] = newDrop(false);
          }
          // Nieve
          if (flakes.length) {
            ctx.fillStyle = rgba('#ffffff', 0.85 * I);
            for (const f of flakes) {
              f.y += (0.4 + f.z * 1.3) * dpr * k; f.x += (Math.sin(t * 0.001 + f.ph) * 0.5 + wx) * f.z * dpr * k;
              if (f.y > H) { f.y = -5; f.x = R.float(0, W); }
              if (f.x > W) f.x -= W; else if (f.x < 0) f.x += W;
              ctx.globalAlpha = 0.35 + f.z * 0.65;
              ctx.beginPath(); ctx.arc(f.x, f.y, f.z * 2.6 * dpr, 0, TAU); ctx.fill();
            }
            ctx.globalAlpha = 1;
            const fr = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
            fr.addColorStop(0, 'rgba(255,255,255,0)'); fr.addColorStop(1, rgba('#e8f4ff', 0.28));
            ctx.fillStyle = fr; ctx.fillRect(0, 0, W, H);
          }
          // Niebla
          for (const f of fogs) {
            f.x += f.v * k; if (f.x - f.r > W) f.x = -f.r;
            const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
            g.addColorStop(0, rgba('#c9d3e0', 0.12 * P.fog)); g.addColorStop(1, 'rgba(201,211,224,0)');
            ctx.fillStyle = g; ctx.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
          }
          // Cielo despejado: rayos de sol o luciérnagas
          if (motes.length) {
            ctx.globalCompositeOperation = 'lighter';
            if (!isNight) {
              for (let r = 0; r < 5; r++) {
                const a = -0.9 + r * 0.17 + Math.sin(t * 0.0002 + r) * 0.04;
                ctx.save(); ctx.translate(W * 0.15, -H * 0.05); ctx.rotate(a);
                const g = ctx.createLinearGradient(0, 0, H * 1.3, 0);
                g.addColorStop(0, rgba('#fff1c9', 0.16 * I)); g.addColorStop(1, 'rgba(255,241,201,0)');
                ctx.fillStyle = g; ctx.fillRect(0, -18 * dpr * (r + 1), H * 1.3, 18 * dpr * (r % 2 + 1)); ctx.restore();
              }
            }
            for (const m of motes) {
              m.x += (Math.cos(t * 0.0006 + m.ph) * 0.4 + wx * 0.3) * dpr * k;
              m.y += Math.sin(t * 0.0005 + m.ph * 2) * 0.35 * dpr * k;
              if (m.x > W) m.x = 0; else if (m.x < 0) m.x = W;
              const tw = isNight ? 0.5 + 0.5 * Math.sin(t * 0.003 * m.s + m.ph) : 0.6;
              softDot(ctx, m.x, m.y, (isNight ? 7 : 3) * m.s * dpr, isNight ? pal.accent : '#fff6dc', 0.55 * tw * I);
            }
          }
          // Relámpagos
          if (P.lightning && Math.random() < 0.0045 * k) { flash = 1; bolt = makeBolt(); }
          if (flash > 0.02) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = rgba('#dfe8ff', 0.35 * flash); ctx.fillRect(0, 0, W, H);
            if (bolt && flash > 0.4) {
              ctx.strokeStyle = rgba('#ffffff', flash); ctx.lineWidth = 2.2 * dpr; ctx.shadowColor = pal.accent; ctx.shadowBlur = 18 * dpr;
              ctx.beginPath(); bolt.forEach(([bx, by], i) => (i ? ctx.lineTo(bx, by) : ctx.moveTo(bx, by))); ctx.stroke();
              ctx.shadowBlur = 0;
            }
            flash *= 0.9;
          }
          // Dedo: limpia el vaho
          const p = env.pointer;
          if (p.active) { ctx.globalCompositeOperation = 'lighter'; softDot(ctx, p.x, p.y, 90 * dpr, pal.c2, 0.12); }
        },
        dispose() {},
      };
    },
  });
})(window.AURA);
