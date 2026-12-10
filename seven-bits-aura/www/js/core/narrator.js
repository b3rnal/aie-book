/* AURA · Narrador: la misma realidad contada con distintas personalidades.
 * Cada tono cambia el texto Y el comportamiento visual (saturación, ritmo, rebote).
 * En producción, un modelo (p. ej. Claude) reescribe noticias reales en cada tono;
 * aquí usamos titulares de demostración con variantes curadas. */
(function (A) {
  'use strict';

  const TONES = {
    kids:    { id: 'kids',    name: 'Infantil', badge: 'Apto menores', icon: '🧸', sat: 1.25, speed: 1.15, bounce: 1, grain: 0.02, rating: 'todo público' },
    fun:     { id: 'fun',     name: 'Divertido', badge: 'Animado', icon: '🎉', sat: 1.15, speed: 1.3, bounce: 0.6, grain: 0.04, rating: '+7' },
    calm:    { id: 'calm',    name: 'Sereno', badge: 'Poético', icon: '🌙', sat: 0.9, speed: 0.7, bounce: 0, grain: 0.05, rating: 'todo público' },
    serious: { id: 'serious', name: 'Serio', badge: 'Informativo', icon: '📰', sat: 0.7, speed: 0.85, bounce: 0, grain: 0.06, rating: '+12' },
    raw:     { id: 'raw',     name: 'Crudo', badge: 'Explícito y serio', icon: '⚠️', sat: 0.55, speed: 1.0, bounce: 0, grain: 0.09, rating: '+16' },
  };

  /** Titulares de DEMOSTRACIÓN (ficticios), cada uno narrado en 5 tonos. */
  const NEWS = [
    {
      id: 'exoplaneta', positive: true, topic: 'Ciencia', mood: 'wonder',
      kids: '¡Unos científicos encontraron señales de agua en un planeta lejano! Quizá algún día sepamos si tiene nubes como las nuestras. ☁️',
      fun: 'Un telescopio espacial le hizo zoom a un planeta lejano y ¡sorpresa! vapor de agua. El universo acaba de mandar un "visto" interesante. 🔭',
      calm: 'Muy lejos, en la luz de otra estrella, un planeta respira vapor de agua. El cosmos se siente un poco menos solo esta noche.',
      serious: 'Un telescopio espacial detectó vapor de agua en la atmósfera de un exoplaneta templado. Los equipos piden cautela hasta confirmar los datos.',
      raw: 'Vapor de agua detectado en un exoplaneta. No es prueba de vida. Es un dato: hay química habitable más allá del sistema solar, y apenas empezamos a medirla.',
    },
    {
      id: 'frio', positive: false, topic: 'Clima', mood: 'cold',
      kids: 'Llegó un frío muy fuerte al norte. ¡Bufanda, gorro y chocolate caliente! Y no olvides abrigar a tus mascotas. 🧣',
      fun: 'El norte decidió jugar a ser congelador: temperaturas en picada y la cobija subiendo al podio de MVP. 🥶',
      calm: 'El aire del norte baja despacio, blanco y quieto. Es temporada de ventanas empañadas y manos alrededor de una taza.',
      serious: 'Una ola de frío atípica reduce las temperaturas en el norte del continente. Protección civil recomienda proteger a población vulnerable.',
      raw: 'Frío extremo en el norte. Las hipotermias matan sobre todo a personas sin techo y adultos mayores. Si puedes ayudar a alguien hoy, hazlo.',
    },
    {
      id: 'semaforos', positive: true, topic: 'Tecnología', mood: 'tech',
      kids: '¡Hay semáforos que piensan! Miran cuántos coches pasan y cambian de color para que todos lleguen más rápido. 🚦',
      fun: 'Los semáforos ya tienen cerebro: ahora sí, el "siga, siga" lo decide una IA. Tu claxon puede tomarse vacaciones. 🤖',
      calm: 'En algunas ciudades, la luz de los semáforos aprende el pulso de la calle y deja que el tráfico fluya como un río.',
      serious: 'Varias ciudades prueban semáforos adaptativos con inteligencia artificial. Los pilotos reportan menos tiempo de espera en cruces críticos.',
      raw: 'IA controlando semáforos: menos espera, sí. También más datos de movilidad de cada ciudadano. La pregunta incómoda es quién los guarda.',
    },
    {
      id: 'monarcas', positive: true, topic: 'Naturaleza', mood: 'nature',
      kids: '¡Las mariposas monarca llegaron a su casa de invierno después de un viaje larguísimo! Son pequeñitas pero muy valientes. 🦋',
      fun: 'Millones de mariposas monarca completaron su road trip anual de miles de kilómetros. Sin GPS, sin escalas, puro talento. 🦋',
      calm: 'Los bosques se tiñen de naranja: las monarcas regresan, una a una, como si el otoño tuviera alas.',
      serious: 'Las mariposas monarca llegan a sus santuarios de invierno. Especialistas monitorean la superficie ocupada para evaluar la población.',
      raw: 'Las monarcas llegaron, pero cada año ocupan menos bosque. Tala, pesticidas y clima extremo las están reduciendo. Es medible y es grave.',
    },
  ];

  const pad = (n) => String(n).padStart(2, '0');
  function clock(hour) { const h = Math.floor(hour), m = Math.floor((hour - h) * 60); return pad(h) + ':' + pad(m); }

  /** Frase de contexto (sin noticia) en el tono elegido. */
  function contextLine(ctx, toneId) {
    const w = ctx.weather, p = ctx.place;
    const t = Math.round(w.temp);
    const fest = ctx.culture ? ctx.culture.label : null;
    switch (toneId) {
      case 'kids':
        return `¡Hola desde ${p.city}! Hace ${t}°C y el cielo está ${w.label}. ${w.kind === 'rain' ? '¡Día de charcos! ☔' : w.kind === 'snow' ? '¡Está nevando! ⛄' : '¡Que tengas un día brillante! ✨'}`;
      case 'fun':
        return `${p.city} reportándose: ${t}°C, ${w.label} y viento del ${w.compass}. ${fest ? 'Modo ' + fest + ' activado 🎊' : 'Nivel de vibra: óptimo 😎'}`;
      case 'calm':
        return `${ctx.dayPart[0].toUpperCase() + ctx.dayPart.slice(1)} en ${p.city}. ${t} grados, ${w.label}. ${ctx.moon.name} sobre ${p.countryName}; todo respira a su ritmo.`;
      case 'serious':
        return `${p.city}, ${p.countryName} · ${clock(ctx.hour)} · ${t}°C · ${w.label} · viento ${Math.round(w.windSpeed)} km/h ${w.compass} · ${ctx.season}.`;
      case 'raw':
        return `${t}°C en ${p.city}. ${w.label}. Viento ${Math.round(w.windSpeed)} km/h. ${w.simulated ? 'Dato sintetizado: sin conexión al servicio meteorológico.' : 'Dato real, medido hace minutos.'}`;
      default:
        return `${p.city} · ${t}°C · ${w.label}`;
    }
  }

  function pickNews(ctx, rng, preferMood) {
    const pool = preferMood ? NEWS.filter((n) => n.mood === preferMood) : [];
    return (pool.length ? rng.pick(pool) : rng.pick(NEWS));
  }

  /** Noticias permitidas por el perfil: 'no' → ninguna, 'positivas' → solo buenas noticias. */
  function newsFor(profile) {
    if (!profile || profile.noticias === 'no') return [];
    return profile.noticias === 'positivas' ? NEWS.filter((n) => n.positive) : NEWS;
  }

  A.Narrator = { TONES, NEWS, contextLine, pickNews, clock, newsFor };
})(window.AURA);
