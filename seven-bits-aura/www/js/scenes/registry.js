/* AURA · Registro de escenas.
 * Contrato de una escena:
 *   create(canvas, env) → { resize(W, H, dpr), frame(t, dt), dispose() }
 *   env = { spec, palette, params, live:{intensity,speed,density}, rng, noise, pointer:{x,y,active}, words }
 * `kind` es '2d' o 'webgl' para que el motor elija el lienzo correcto. */
(function (A) {
  'use strict';
  const defs = {};
  A.Scenes = {
    register(id, def) { defs[id] = Object.assign({ id }, def); },
    get(id) { return defs[id]; },
    list() { return Object.keys(defs); },
    /** Helper común: cubos de color para dibujar miles de trazos con pocos `stroke()`. */
    buckets(n, k) { const b = Array.from({ length: k }, () => []); for (let i = 0; i < n; i++) b[i % k].push(i); return b; },
  };
})(window.AURA);
