/* AURA · ADN del día.
 * Convierte el contexto real en genes normalizados (0..1). Las escenas de la familia «Naturaleza»
 * no dibujan una imagen: ejecutan reglas simples cuyos parámetros salen de estos genes, y la forma
 * EMERGE de la interacción (como una planta, un moho o la piel de un pez). Mismo día y lugar → mismo
 * organismo; cambia el clima o la hora → cambia su comportamiento. */
(function (A) {
  'use strict';
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const SEASON = { primavera: 0, verano: 0.25, otoño: 0.5, invierno: 0.75 };
  const FIB = [1, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987, 1597, 2584, 4181];

  function from(ctx, spec, profile) {
    const w = ctx.weather, rng = new A.util.Rng((spec.seed ^ 0x9e3779b9) >>> 0);
    const persona = (A.Profile && A.Profile.PERSONAS[(profile || {}).persona]) || { energy: 0.5 };
    const sr = w.sunrise || 6.8, ss = w.sunset || 18.6, h = ctx.hour;
    const light = h > sr && h < ss ? Math.sin(Math.PI * (h - sr) / (ss - sr)) : 0;
    const g = {
      calor: clamp((w.temp + 5) / 40),
      humedad: clamp((w.humidity != null ? w.humidity : 55) / 100),
      viento: clamp((w.windSpeed || 0) / 40),
      lluvia: { rain: 0.7, drizzle: 0.4, storm: 1, snow: 0.6 }[w.kind] || 0,
      nubes: clamp((w.cloud != null ? w.cloud : 40) / 100),
      luz: light,
      luna: ctx.moon ? ctx.moon.illumination : 0.5,
      estacion: SEASON[ctx.season] != null ? SEASON[ctx.season] : 0,
      pulso: clamp(0.25 + (w.windSpeed || 0) / 60 + (w.kind === 'storm' ? 0.4 : 0) + light * 0.2),
      caracter: persona.energy != null ? persona.energy : 0.5,
      azar: rng.next(),
      windDir: ((w.windDir || 0) + 180) % 360 * Math.PI / 180,
    };
    g.season = ctx.season; g.rng = rng;
    return g;
  }

  /** Número de Fibonacci más cercano a n. */
  const fib = (n) => FIB.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a));
  const pct = (v) => Math.round(v * 100) + '%';

  A.Genome = { from, fib, FIB, pct, PHI: (1 + Math.sqrt(5)) / 2, GOLDEN_ANGLE: Math.PI * (3 - Math.sqrt(5)) };
})(window.AURA);
