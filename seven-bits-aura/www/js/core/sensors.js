/* AURA · Sensores de movimiento.
 * Convierte el giroscopio (DeviceOrientation) en tres señales suaves que cada escena usa a su manera:
 *   tilt    → inclinación relativa a como sostienes el teléfono (-1..1); vuelve al centro en ~12 s si lo dejas quieto.
 *   gravity → hacia dónde "cae" el mundo en coordenadas de pantalla (x→derecha, y→abajo). Ideal para fluidos y partículas.
 *   shake   → energía de una sacudida (0..1), decae sola.
 * Sin giroscopio (PC, permiso negado) usa el puntero; si tampoco hay, una deriva suave automática,
 * para que la escena nunca se vea estática. iOS exige permiso tras un toque: `enable()`. */
(function (A) {
  'use strict';
  const clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));
  const DEG = Math.PI / 180;

  const S = {
    tilt: { x: 0, y: 0 }, gravity: { x: 0, y: 1 }, shake: 0,
    source: 'auto',            // 'gyro' | 'pointer' | 'auto'
    enabled: true, strength: 1,
    _raw: null, _base: null, _ptr: null, _lastGyro: 0, _t: 0, _prev: null,
  };

  function onOrient(e) {
    if (e.beta == null || e.gamma == null) return;
    S._raw = { beta: e.beta, gamma: e.gamma };
    if (!S._base) S._base = { beta: e.beta, gamma: e.gamma };
    S._lastGyro = performance.now();
    S.source = 'gyro';
  }
  function onMotion(e) {
    const a = e.acceleration;
    if (!a || a.x == null) return;
    const m = Math.hypot(a.x, a.y, a.z || 0);
    if (m > 12) S.shake = Math.min(1, S.shake + (m - 12) / 18);
  }
  function onPointer(e) {
    if (e.pointerType !== 'mouse') return; // en táctil el dedo ya interactúa con la escena
    S._ptr = { x: (e.clientX / innerWidth) * 2 - 1, y: (e.clientY / innerHeight) * 2 - 1, t: performance.now() };
  }

  /** Pide permiso cuando el sistema lo exige (iOS 13+). Llamar desde un toque del usuario. */
  async function enable() {
    try {
      const D = window.DeviceOrientationEvent;
      if (D && typeof D.requestPermission === 'function') {
        const r = await D.requestPermission();
        if (r !== 'granted') return false;
        const M = window.DeviceMotionEvent;
        if (M && typeof M.requestPermission === 'function') await M.requestPermission().catch(() => {});
      }
    } catch (e) { return false; }
    return true;
  }
  const needsPermission = () => !!(window.DeviceOrientationEvent && typeof window.DeviceOrientationEvent.requestPermission === 'function');

  /** Re-centra la inclinación en la postura actual. */
  function recenter() { S._base = S._raw ? { ...S._raw } : null; }

  /** Avanza el filtro; el motor lo llama una vez por cuadro. */
  function update(dt) {
    S._t += dt;
    const k = 1 - Math.exp(-dt / 90);            // suavizado ~90 ms
    let tx = 0, ty = 0, gx = 0, gy = 1;
    const gyroLive = S.enabled && performance.now() - S._lastGyro < 1500 && S._raw;
    if (gyroLive) {
      const r = S._raw, b = S._base;
      // la base sigue muy despacio a la postura: el efecto es relativo a cómo lo sostienes
      b.beta += (r.beta - b.beta) * (1 - Math.exp(-dt / 12000));
      b.gamma += (r.gamma - b.gamma) * (1 - Math.exp(-dt / 12000));
      tx = clamp((r.gamma - b.gamma) / 28); ty = clamp((r.beta - b.beta) / 28);
      gx = Math.sin(clamp(r.gamma, -90, 90) * DEG); gy = Math.sin(clamp(r.beta, -90, 90) * DEG);
    } else if (S._ptr && performance.now() - S._ptr.t < 4000) {
      S.source = 'pointer';
      tx = S._ptr.x; ty = S._ptr.y; gx = S._ptr.x * 0.8; gy = 0.6 + S._ptr.y * 0.4;
    } else {
      S.source = 'auto';
      const t = S._t / 1000;
      tx = Math.sin(t * 0.21) * 0.45; ty = Math.sin(t * 0.13 + 1.3) * 0.35;
      gx = Math.sin(t * 0.17) * 0.35; gy = 0.85;
    }
    const s = S.strength;
    S.tilt.x += (tx * s - S.tilt.x) * k; S.tilt.y += (ty * s - S.tilt.y) * k;
    S.gravity.x += (gx - S.gravity.x) * k; S.gravity.y += (gy - S.gravity.y) * k;
    S.shake *= Math.exp(-dt / 400);
  }

  window.addEventListener('deviceorientation', onOrient);
  window.addEventListener('devicemotion', onMotion);
  window.addEventListener('pointermove', onPointer, { passive: true });

  A.Sensors = Object.assign(S, { enable, needsPermission, recenter, update });
})(window.AURA);
