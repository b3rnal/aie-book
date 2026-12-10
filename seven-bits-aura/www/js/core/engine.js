/* AURA · Motor de render.
 *  - Monta la escena elegida en el lienzo adecuado (2D o WebGL).
 *  - Ajusta DPR y calidad automáticamente según los FPS reales del dispositivo.
 *  - Capa FX global: el clima real (lluvia/nieve/relámpago) se superpone a cualquier escena.
 *  - Pausa en segundo plano (batería) y exporta el fondo a PNG. */
(function (A) {
  'use strict';
  const { rgba, TAU, Rng } = A.util;

  class Engine {
    constructor(els) {
      this.els = els;                 // { gl, c2d, style, fx, stage }
      this.style = new A.Styles.StyleLayer(els.style);
      this.scene = null; this.env = null; this.kind = null;
      this.quality = 1; this.mode = 'auto';
      this.raf = 0; this.last = 0; this.t = 0; this.ema = 16.7; this.slow = 0;
      this.fx = { drops: [], flash: 0 };
      this.onFps = null;
      this._loop = this._loop.bind(this);
      this._bindPointer();
      window.addEventListener('resize', () => this.resize());
      document.addEventListener('visibilitychange', () => (document.hidden ? this.stop() : this.start()));
    }

    get dpr() {
      const base = Math.min(window.devicePixelRatio || 1, 2);
      const q = this.mode === 'alta' ? 1 : this.mode === 'eficiente' ? 0.6 : this.quality;
      return Math.max(0.75, base * q);
    }

    mount(spec, env) {
      this.unmount();
      const def = A.Scenes.get(spec.scene);
      this.kind = def.kind;
      const canvas = def.kind === 'webgl' ? this.els.gl : this.els.c2d;
      this.els.gl.style.display = def.kind === 'webgl' ? 'block' : 'none';
      this.els.c2d.style.display = def.kind === 'webgl' ? 'none' : 'block';
      this.env = env; this.spec = spec;
      try {
        this.scene = def.create(canvas, env);
      } catch (e) {
        console.warn('[AURA] escena falló, usando Corrientes:', e.message);
        spec.scene = 'flow'; spec.sceneName = A.Director.CATALOG.flow.name;
        return this.mount(spec, env);
      }
      this._buildFx();
      this.resize();
      this.start();
    }

    unmount() { if (this.scene) { this.scene.dispose(); this.scene = null; } }

    resize() {
      if (!this.scene) return;
      const dpr = this.dpr, w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
      const target = this.kind === 'webgl' ? this.els.gl : this.els.c2d;
      for (const c of [target, this.els.fx]) { c.width = w; c.height = h; }
      this.W = w; this.H = h; this.curDpr = dpr;
      this.scene.resize(w, h, dpr);
      this.style.set(this.spec.motif || 'none', this.env.palette, new Rng(this.spec.seed ^ 0x5eb), w, h, dpr);
      this._buildFx();
    }

    /** Re-construye partículas (p. ej. cambió la densidad) sin re-generar la escena. */
    rebuild() { if (this.scene && this.scene.rebuild) this.scene.rebuild(); this._buildFx(); }

    start() { if (!this.raf && this.scene && !document.hidden) { this.last = performance.now(); this.raf = requestAnimationFrame(this._loop); } }
    stop() { cancelAnimationFrame(this.raf); this.raf = 0; }

    _loop(now) {
      this.raf = requestAnimationFrame(this._loop);
      const dt = Math.min(now - this.last, 100); this.last = now; this.t += dt;
      this.scene.frame(this.t, dt);
      this.style.frame(this.t, dt, this.env.live.intensity);
      this._fxFrame(dt);
      this._autoQuality(dt);
    }

    _autoQuality(dt) {
      this.ema = this.ema * 0.95 + dt * 0.05;
      if (this.onFps) this.onFps(1000 / this.ema);
      if (this.mode !== 'auto') return;
      if (this.ema > 26) this.slow++; else this.slow = Math.max(0, this.slow - 2);
      if (this.slow > 90 && this.quality > 0.5) {
        this.quality = Math.max(0.5, this.quality * 0.82); this.slow = 0; this.ema = 16.7;
        this.resize();
      }
    }

    /* ---------- Capa de clima global ---------- */
    _buildFx() {
      const P = this.env && this.env.params; if (!P || !this.W) return;
      const fxc = this.els.fx.getContext('2d');
      fxc.clearRect(0, 0, this.W, this.H);
      const r = new Rng(7);
      const on = this.spec.scene !== 'glass' && P.precip.type !== 'none';
      const n = on ? Math.round((P.precip.type === 'snow' ? 140 : 180) * P.precip.intensity * this.env.live.density) : 0;
      this.fx.drops = Array.from({ length: n }, () => ({ x: r.float(0, this.W), y: r.float(0, this.H), z: r.float(0.3, 1) }));
      this.fx.on = on || (P.lightning && this.spec.scene !== 'glass');
    }

    _fxFrame(dt) {
      if (!this.fx.on) return;
      const P = this.env.params, c = this.els.fx.getContext('2d'), d = this.curDpr, k = Math.min(dt / 16.7, 3);
      c.clearRect(0, 0, this.W, this.H);
      const wx = P.wind.x * (0.3 + P.wind.strength);
      if (P.precip.type === 'rain') {
        c.strokeStyle = 'rgba(210,228,255,0.32)'; c.lineWidth = d; c.beginPath();
        for (const p of this.fx.drops) {
          const v = (12 + p.z * 12) * d * k;
          p.y += v; p.x += wx * v * 0.4;
          if (p.y > this.H) { p.y = -20; p.x = Math.random() * this.W * 1.2 - this.W * 0.1; }
          c.moveTo(p.x, p.y); c.lineTo(p.x - wx * 8 * d, p.y - 16 * d * p.z);
        }
        c.stroke();
      } else if (P.precip.type === 'snow') {
        c.fillStyle = 'rgba(255,255,255,0.8)';
        for (const p of this.fx.drops) {
          p.y += (0.5 + p.z) * d * k; p.x += (Math.sin(this.t * 0.001 + p.z * 9) * 0.6 + wx) * d * k;
          if (p.y > this.H) { p.y = -4; p.x = Math.random() * this.W; }
          c.globalAlpha = p.z; c.beginPath(); c.arc(p.x, p.y, p.z * 2.4 * d, 0, TAU); c.fill();
        }
        c.globalAlpha = 1;
      }
      if (P.lightning) {
        if (Math.random() < 0.004 * k) this.fx.flash = 1;
        if (this.fx.flash > 0.02) { c.fillStyle = rgba('#e6edff', 0.3 * this.fx.flash); c.fillRect(0, 0, this.W, this.H); this.fx.flash *= 0.88; }
      }
    }

    /* ---------- Interacción ---------- */
    _bindPointer() {
      const st = this.els.stage;
      const set = (e, active) => {
        const d = this.curDpr || 1;
        this.env && Object.assign(this.env.pointer, { x: e.clientX * d, y: e.clientY * d, active });
      };
      st.addEventListener('pointerdown', (e) => set(e, true));
      st.addEventListener('pointermove', (e) => { if (this.env && (this.env.pointer.active || e.pointerType === 'mouse')) set(e, this.env.pointer.active || e.buttons > 0); });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => st.addEventListener(ev, (e) => set(e, false)));
    }

    /* ---------- Exportación ---------- */
    composite(scale = 1, watermark = true) {
      const src = this.kind === 'webgl' ? this.els.gl : this.els.c2d;
      const out = document.createElement('canvas');
      out.width = Math.round(src.width * scale); out.height = Math.round(src.height * scale);
      const c = out.getContext('2d');
      c.drawImage(src, 0, 0, out.width, out.height);
      if (this.style.draw) c.drawImage(this.els.style, 0, 0, out.width, out.height);
      if (this.fx.on) c.drawImage(this.els.fx, 0, 0, out.width, out.height);
      if (watermark) {
        const s = out.width / 400;
        c.font = `600 ${9 * s}px system-ui, sans-serif`; c.textAlign = 'center';
        c.fillStyle = 'rgba(255,255,255,0.45)';
        c.fillText('SEVEN·BITS  ·  AURA  ·  ' + this.spec.title.toUpperCase(), out.width / 2, out.height - 18 * s);
      }
      return out;
    }
  }

  A.Engine = Engine;
})(window.AURA);
