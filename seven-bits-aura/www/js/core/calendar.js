/* AURA · Calendario: fiestas nacionales, días internacionales, tradiciones y cielo.
 * Las fechas móviles se CALCULAN (Pascua por cómputo gregoriano, n-ésimo día de la semana,
 * lunas llenas por fase lunar), así que no hay tablas que caduquen. Todo corre en el dispositivo. */
(function (A) {
  'use strict';

  /** [MM-DD, nombre, categoría, países (null = todos), emoji, lente sugerida] */
  const FIXED = [
    ['01-01', 'Año Nuevo', 'internacional', null, '🎆', 'deco'],
    ['01-06', 'Día de Reyes', 'tradicion', ['MX', 'ES', 'AR', 'CO', 'PE', 'CL', 'VE', 'GT'], '👑', 'popular_mx'],
    ['02-02', 'Día de la Candelaria', 'tradicion', ['MX'], '🕯️', 'popular_mx'],
    ['02-05', 'Día de la Constitución', 'nacional', ['MX'], '📜', 'suizo'],
    ['02-14', 'Día del Amor y la Amistad', 'internacional', null, '💌', 'pop'],
    ['02-24', 'Día de la Bandera', 'nacional', ['MX'], '🇲🇽', 'popular_mx'],
    ['03-08', 'Día Internacional de la Mujer', 'internacional', null, '💜', 'suizo'],
    ['03-21', 'Día Mundial de la Poesía', 'internacional', null, '🖋️', 'zen'],
    ['03-21', 'Natalicio de Benito Juárez', 'nacional', ['MX'], '📜', 'suizo'],
    ['04-22', 'Día de la Tierra', 'internacional', null, '🌍', 'nouveau'],
    ['04-23', 'Día del Libro', 'internacional', null, '📚', 'nouveau'],
    ['04-30', 'Día del Niño', 'nacional', ['MX'], '🧸', 'pop'],
    ['05-01', 'Día del Trabajo', 'internacional', null, '🛠️', 'constructivismo'],
    ['05-05', 'Batalla de Puebla', 'nacional', ['MX'], '🎖️', 'popular_mx'],
    ['05-10', 'Día de las Madres', 'nacional', ['MX', 'GT'], '💐', 'nouveau'],
    ['05-15', 'Día del Maestro', 'nacional', ['MX'], '🍎', 'bauhaus'],
    ['05-25', 'Revolución de Mayo', 'nacional', ['AR'], '🇦🇷', 'constructivismo'],
    ['06-05', 'Día Mundial del Medio Ambiente', 'internacional', null, '🌱', 'nouveau'],
    ['06-08', 'Día Mundial de los Océanos', 'internacional', null, '🌊', 'ukiyoe'],
    ['06-21', 'Día de la Música', 'internacional', null, '🎶', 'psicodelia'],
    ['06-24', 'Inti Raymi', 'tradicion', ['PE', 'BO', 'EC'], '☀️', 'andino'],
    ['07-04', 'Día de la Independencia', 'nacional', ['US'], '🎇', 'pop'],
    ['07-09', 'Día de la Independencia', 'nacional', ['AR'], '🇦🇷', 'constructivismo'],
    ['07-20', 'Día de la Independencia', 'nacional', ['CO'], '🇨🇴', 'andino'],
    ['07-28', 'Fiestas Patrias', 'nacional', ['PE'], '🇵🇪', 'andino'],
    ['09-15', 'Noche del Grito', 'nacional', ['MX'], '🔔', 'popular_mx'],
    ['09-16', 'Día de la Independencia', 'nacional', ['MX'], '🇲🇽', 'popular_mx'],
    ['09-18', 'Fiestas Patrias', 'nacional', ['CL'], '🇨🇱', 'andino'],
    ['09-21', 'Día Internacional de la Paz', 'internacional', null, '🕊️', 'zen'],
    ['10-12', 'Fiesta Nacional', 'nacional', ['ES'], '🇪🇸', 'islamica'],
    ['10-31', 'Noche de Brujas', 'internacional', null, '🎃', 'pop'],
    ['11-01', 'Día de Muertos', 'tradicion', ['MX', 'GT'], '💀', 'popular_mx'],
    ['11-02', 'Día de Muertos', 'tradicion', ['MX', 'GT'], '🌼', 'popular_mx'],
    ['11-20', 'Día de la Revolución', 'nacional', ['MX'], '🇲🇽', 'constructivismo'],
    ['12-12', 'Día de la Virgen de Guadalupe', 'tradicion', ['MX'], '🌹', 'popular_mx'],
    ['12-16', 'Comienzan las Posadas', 'tradicion', ['MX', 'GT'], '🪅', 'popular_mx'],
    ['12-24', 'Nochebuena', 'tradicion', null, '🌟', 'deco'],
    ['12-25', 'Navidad', 'tradicion', null, '🎄', 'deco'],
    ['12-31', 'Nochevieja', 'internacional', null, '🥂', 'deco'],
  ];

  /** Equinoccios y solsticios (fecha UTC aproximada; puede variar ±1 día según tu huso). */
  const SKY = {
    2026: ['03-20', '06-21', '09-23', '12-21'], 2027: ['03-20', '06-21', '09-23', '12-22'], 2028: ['03-20', '06-20', '09-22', '12-21'],
  };
  const SKY_NAMES = ['Equinoccio de marzo', 'Solsticio de junio', 'Equinoccio de septiembre', 'Solsticio de diciembre'];

  const at = (y, m, d) => new Date(y, m - 1, d);
  const fromMD = (y, md) => { const [m, d] = md.split('-').map(Number); return at(y, m, d); };

  /** Domingo de Pascua (algoritmo gregoriano anónimo / Meeus). */
  function easter(Y) {
    const a = Y % 19, b = Math.floor(Y / 100), c = Y % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return at(Y, month, day);
  }
  const addDays = (date, n) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
  /** n-ésimo día de la semana del mes (weekday 0 = domingo). */
  function nthWeekday(Y, month, weekday, n) {
    const first = at(Y, month, 1);
    return at(Y, month, 1 + ((7 + weekday - first.getDay()) % 7) + (n - 1) * 7);
  }

  function eventsForYear(Y) {
    const ev = FIXED.map(([md, name, cat, countries, emoji, lens]) => ({ date: fromMD(Y, md), name, cat, countries, emoji, lens }));
    const E = easter(Y);
    ev.push(
      { date: addDays(E, -47), name: 'Carnaval', cat: 'tradicion', countries: null, emoji: '🎭', lens: 'psicodelia' },
      { date: addDays(E, -46), name: 'Miércoles de Ceniza', cat: 'tradicion', countries: null, emoji: '✝️', lens: 'zen' },
      { date: addDays(E, -7), name: 'Domingo de Ramos · inicia Semana Santa', cat: 'tradicion', countries: null, emoji: '🌿', lens: 'zen' },
      { date: E, name: 'Domingo de Pascua', cat: 'tradicion', countries: null, emoji: '🐣', lens: 'nouveau' },
      { date: nthWeekday(Y, 11, 4, 4), name: 'Día de Acción de Gracias', cat: 'nacional', countries: ['US'], emoji: '🦃', lens: 'nouveau' },
      { date: nthWeekday(Y, 5, 0, 2), name: 'Día de las Madres', cat: 'nacional', countries: ['US', 'CO', 'CL', 'PE', 'VE'], emoji: '💐', lens: 'nouveau' },
      { date: nthWeekday(Y, 6, 0, 3), name: 'Día del Padre', cat: 'nacional', countries: ['MX', 'US', 'CO', 'CL', 'PE', 'AR', 'VE'], emoji: '👔', lens: 'suizo' },
    );
    (SKY[Y] || []).forEach((md, i) => ev.push({ date: fromMD(Y, md), name: SKY_NAMES[i] + ' (aprox.)', cat: 'astronomia', countries: null, emoji: i % 2 ? '☀️' : '⚖️', lens: 'zen' }));
    return ev;
  }

  /** Lunas llenas y nuevas en los próximos `days` días, calculadas por fase. */
  function moons(from, days) {
    const out = [];
    let prev = A.Context.moonPhase(addDays(from, -1)).phase;
    for (let i = 0; i <= days; i++) {
      const d = addDays(from, i), p = A.Context.moonPhase(new Date(d.getTime() + 12 * 3600e3)).phase;
      if (prev < 0.5 && p >= 0.5) out.push({ date: d, name: 'Luna llena', cat: 'astronomia', countries: null, emoji: '🌕', lens: 'zen' });
      if (p < prev) out.push({ date: d, name: 'Luna nueva · cielo oscuro', cat: 'astronomia', countries: null, emoji: '🌑', lens: 'synthwave' });
      prev = p;
    }
    return out;
  }

  /** Próximos eventos relevantes para este país y estas preferencias. */
  function upcoming(now, country, cats, days = 40) {
    const today = at(now.getFullYear(), now.getMonth() + 1, now.getDate());
    const limit = addDays(today, days);
    const wanted = new Set(cats && cats.length ? cats : ['nacional', 'internacional', 'astronomia', 'tradicion']);
    const all = eventsForYear(today.getFullYear()).concat(eventsForYear(today.getFullYear() + 1), moons(today, days));
    return all
      .filter((e) => e.date >= today && e.date <= limit && wanted.has(e.cat) && (!e.countries || e.countries.includes(country)))
      .map((e) => Object.assign(e, { daysLeft: Math.round((e.date - today) / 864e5) }))
      .sort((a, b) => a.date - b.date);
  }

  const CAT_LABEL = { nacional: 'Fiesta nacional', internacional: 'Día internacional', astronomia: 'Cielo', tradicion: 'Tradición' };
  const fmt = (d) => d.toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' });

  A.Calendar = { upcoming, easter, nthWeekday, CAT_LABEL, fmt };
})(window.AURA);
