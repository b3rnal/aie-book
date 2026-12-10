/* Escena «Red Neural»: el pensamiento del Director hecho visible.
 * Nodos que derivan con ruido, sinapsis por proximidad y pulsos de luz que viajan
 * cargando las señales reales del contexto (ciudad, clima, hora…). El dedo se vuelve una neurona. */
(function (A) {
  'use strict';
  const { rgba, TAU } = A.util;

  A.Scenes.register('neural', {
    kind: '2d',
    create(canvas, env) {
      const ctx = canvas.getContext('2d', { alpha: false });
      const P = env.params, pal = env.palette, R = env.rng;
      const tokens = env.tokens || [];
      let W, H, dpr, nodes = [], pulses = [], labels = [], linkR;

      function build() {
        const n = Math.min(190, Math.round((W * H) / (dpr * dpr) / 5200 * P.density * env.live.density));
        linkR = Math.sqrt((W * H) / n) * 1.45;
        nodes = Array.from({ length: n }, (_, i) => ({
          ox: R.float(0, W), oy: R.float(0, H), x: 0, y: 0, ph: R.float(0, 1000), heat: 0, hub: R.chance(0.08), i,
        }));
        pulses = []; labels = [];
      }

      function neighbors(a) {
        const out = [];
        for (const b of nodes) if (b !== a) { const dx = a.x - b.x, dy = a.y - b.y; if (dx * dx + dy * dy < linkR * linkR) out.push(b); }
        return out;
      }

      return {
        resize(w, h, d) { W = w; H = h; dpr = d; build(); },
        rebuild() { build(); },
        frame(t, dt) {
          const k = Math.min(dt / 16.7, 3), sp = P.speed * env.live.speed, I = env.live.intensity;
          const g = ctx.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, Math.max(W, H) * 0.8);
          g.addColorStop(0, pal.bg1); g.addColorStop(1, pal.bg0);
          ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

          const amp = 38 * dpr * (0.6 + P.turbulence * 0.4), z = t * 0.00008 * sp;
          for (const nd of nodes) {
            nd.x = nd.ox + env.noise(nd.ph, 0, z) * amp + P.wind.x * P.wind.strength * Math.sin(t * 0.0004) * 12 * dpr;
            nd.y = nd.oy + env.noise(0, nd.ph, z) * amp;
            nd.heat *= 0.95;
          }
          const ptr = env.pointer;
          const all = ptr.active ? nodes.concat([{ x: ptr.x, y: ptr.y, heat: 1, hub: true, ptr: true }]) : nodes;

          // Sinapsis
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineWidth = 0.8 * dpr;
          const lr2 = linkR * linkR;
          for (let i = 0; i < all.length; i++) {
            const a = all[i];
            for (let j = i + 1; j < all.length; j++) {
              const b = all[j], dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
              if (d2 < lr2) {
                const al = (1 - d2 / lr2) * (0.16 + (a.heat + b.heat) * 0.3) * I;
                ctx.strokeStyle = rgba(a.ptr || b.ptr ? pal.accent : pal.c1, al);
                ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
              }
            }
          }
          // Disparo de pulsos
          if (nodes.length && Math.random() < (0.05 + P.speed * 0.06) * k) {
            const from = ptr.active && Math.random() < 0.5 ? all[all.length - 1] : R.pick(nodes);
            const nb = neighbors(from);
            if (nb.length) pulses.push({ a: from, b: R.pick(nb), p: 0, hops: R.int(2, 6), col: R.pick([pal.c2, pal.accent, '#ffffff']) });
          }
          for (let i = pulses.length - 1; i >= 0; i--) {
            const q = pulses[i];
            q.p += 0.022 * sp * k;
            const x = q.a.x + (q.b.x - q.a.x) * q.p, y = q.a.y + (q.b.y - q.a.y) * q.p;
            ctx.fillStyle = rgba(q.col, 0.95 * I);
            ctx.beginPath(); ctx.arc(x, y, 2.2 * dpr, 0, TAU); ctx.fill();
            ctx.fillStyle = rgba(q.col, 0.15 * I);
            ctx.beginPath(); ctx.arc(x, y, 7 * dpr, 0, TAU); ctx.fill();
            if (q.p >= 1) {
              q.b.heat = 1;
              if (q.b.hub && tokens.length && Math.random() < 0.5 && labels.length < 6) labels.push({ n: q.b, text: R.pick(tokens), life: 1 });
              const nb = q.hops > 0 ? neighbors(q.b).filter((n) => n !== q.a) : [];
              if (nb.length) { q.a = q.b; q.b = R.pick(nb); q.p = 0; q.hops--; } else pulses.splice(i, 1);
            }
          }
          // Nodos
          for (const nd of nodes) {
            const r = (nd.hub ? 2.6 : 1.5) * dpr * (1 + nd.heat * 1.4);
            ctx.fillStyle = rgba(nd.hub ? pal.c2 : pal.c1, (0.5 + nd.heat * 0.5) * I);
            ctx.beginPath(); ctx.arc(nd.x, nd.y, r, 0, TAU); ctx.fill();
            if (nd.heat > 0.3) { ctx.fillStyle = rgba(pal.accent, nd.heat * 0.18 * I); ctx.beginPath(); ctx.arc(nd.x, nd.y, r * 5, 0, TAU); ctx.fill(); }
          }
          // Etiquetas: lo que la IA "está pensando"
          ctx.globalCompositeOperation = 'source-over';
          ctx.font = `500 ${10.5 * dpr}px ui-monospace, Menlo, monospace`;
          ctx.textBaseline = 'middle';
          for (let i = labels.length - 1; i >= 0; i--) {
            const L = labels[i]; L.life -= 0.006 * k;
            if (L.life <= 0) { labels.splice(i, 1); continue; }
            const al = Math.min(1, L.life * 3) * 0.85;
            ctx.fillStyle = rgba(pal.accent, al);
            ctx.fillText('› ' + L.text, L.n.x + 9 * dpr, L.n.y - 9 * dpr);
          }
        },
        dispose() {},
      };
    },
  });
})(window.AURA);
