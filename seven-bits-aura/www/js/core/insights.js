/* AURA · Recomendaciones y análisis EN EL DISPOSITIVO.
 * Reglas transparentes sobre clima, cielo, calendario, recordatorios y perfil.
 * No necesita red ni modelo: si no hay noticias, la revista sigue teniendo contenido propio.
 * Cada tarjeta declara su origen para que el cliente sepa qué se analizó dónde. */
(function (A) {
  'use strict';
  const { Rng, hashString } = A.util;
  const hm = (h) => { const H = Math.floor(h), M = Math.round((h - H) * 60); return String(H).padStart(2, '0') + ':' + String(M % 60).padStart(2, '0'); };

  /** Pensamientos del día: escritos para AURA (sin citas atribuidas), uno por tono. */
  const THOUGHTS = {
    kids: ['Hoy puedes aprender algo nuevo y contárselo a alguien. 🌟', 'Las nubes cambian de forma todo el tiempo. ¿Qué figura ves hoy? ☁️', 'Ser amable también es un superpoder. 💛', 'Mira el cielo antes de dormir: siempre hay algo que descubrir. 🌙'],
    fun: ['Plan del día: hacer una cosa bien y otra por pura diversión. 🎯', 'Si el café no te despierta, que lo haga tu fondo de pantalla. ☕', 'Hoy es un buen día para mandar ese meme que te recordó a alguien. 📲', 'Modo leyenda: activado. Modo excusas: en mantenimiento. 😎'],
    calm: ['Lo que hoy se mueve despacio también está avanzando.', 'Respira al ritmo de la luz que cambia en la ventana.', 'No todo merece tu prisa; algunas cosas merecen tu atención.', 'El día no pide perfección, solo presencia.'],
    serious: ['Una decisión pequeña tomada hoy pesa más que una grande postergada.', 'Revisa tus prioridades: tres cosas importantes bastan para un día bien usado.', 'La información vale lo que vale su fuente. Verifica antes de compartir.', 'Medir es el primer paso para mejorar.'],
    raw: ['Nadie va a hacerlo por ti. Empieza con lo que tienes.', 'El tiempo que pierdes hoy no se recupera. Úsalo o elige conscientemente perderlo.', 'La comodidad es cara: la pagas con lo que no intentaste.', 'Di que no a lo que no importa. Es la única forma de decir que sí a lo que sí.'],
  };

  /**
   * Genera hasta 6 tarjetas. Entrada: contexto efectivo, perfil, spec, eventos y recordatorios.
   * Salida: [{ icon, title, text, src: 'device' }]
   */
  function analyze(ctx, profile, spec, events, reminders) {
    const w = ctx.weather, out = [];
    const add = (icon, title, text) => out.push({ icon, title, text, src: 'device' });
    const kids = spec.tone === 'kids';

    // Clima práctico
    if (w.kind === 'storm') add('⚡', 'Tormenta', kids ? 'Hoy hay truenos: mejor jugar bajo techo.' : 'Tormenta eléctrica: evita espacios abiertos y desconecta lo sensible.');
    else if (w.kind === 'rain' || w.kind === 'drizzle') add('☂️', 'Lleva paraguas', `${w.label[0].toUpperCase() + w.label.slice(1)} en ${ctx.place.city}. Sal con unos minutos de margen.`);
    else if (w.kind === 'snow') add('❄️', 'Nieve', 'Capas, guantes y calzado con agarre.');
    if (w.temp >= 30) add('💧', 'Calor', `${Math.round(w.temp)}°C: hidrátate y busca sombra entre 12:00 y 16:00.`);
    else if (w.temp <= 6) add('🧣', 'Abrígate', `${Math.round(w.temp)}°C ahora mismo.${kids ? ' ¡Bufanda puesta!' : ''}`);
    if (w.windSpeed >= 35) add('🌬️', 'Viento fuerte', `Rachas de ${Math.round(w.windSpeed)} km/h desde el ${w.compass}.`);

    // Cielo
    const toSunset = w.sunset - ctx.hour, toSunrise = w.sunrise - ctx.hour;
    const clear = w.kind === 'clear' || w.kind === 'partly';
    if (toSunset > 0 && toSunset < 2.5 && clear) add('🌇', 'Ocaso a las ' + hm(w.sunset), 'Buen momento para una pausa o una foto: sal 10 minutos antes.');
    if (toSunrise > 0 && toSunrise < 2 && clear) add('🌅', 'Amanece a las ' + hm(w.sunrise), 'El cielo despejado promete un buen amanecer.');
    if ((ctx.dayPart === 'noche' || ctx.dayPart === 'madrugada') && clear) {
      if (ctx.moon.illumination < 0.25) add('🔭', 'Cielo oscuro', 'Luna casi nueva y cielo despejado: buena noche para ver estrellas lejos de las luces.');
      else if (ctx.moon.illumination > 0.9) add('🌕', 'Luna llena', 'La Luna está iluminada al ' + Math.round(ctx.moon.illumination * 100) + '%. Mírala al salir por el horizonte.');
    }

    // Calendario y recordatorios
    const soon = (events || []).find((e) => e.daysLeft <= 7);
    if (soon) add(soon.emoji, soon.daysLeft === 0 ? 'Hoy: ' + soon.name : `En ${soon.daysLeft} día${soon.daysLeft > 1 ? 's' : ''}: ${soon.name}`, A.Calendar.CAT_LABEL[soon.cat] + ' · ' + A.Calendar.fmt(soon.date));
    const rem = (reminders || [])[0];
    if (rem) add('⏰', 'Tu recordatorio', `${rem.r.text} · ${rem.when.toLocaleString('es', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}`);

    // Intereses y estilo
    const lens = spec.lens;
    const I = new Set(profile.intereses || []);
    if (I.has('arte') && lens) add('🎨', 'Edición de hoy: ' + spec.edition, `${lens.desc} (${lens.era}, ${lens.origin}).`);
    if (I.has('ciencia')) add('🌙', 'Dato del cielo', `La Luna está en fase ${ctx.moon.name}, iluminada al ${Math.round(ctx.moon.illumination * 100)}%.`);
    if (I.has('musica')) add('🎧', 'Ritmo sugerido', `${Math.round(70 + spec.features.energy * 70)} BPM: va con la energía de tu día.`);
    if (I.has('bienestar')) add('🧘', 'Pausa 20-20-20', 'Cada 20 minutos mira algo a 6 metros durante 20 segundos.');
    if (I.has('naturaleza') && clear && ctx.dayPart !== 'noche') add('🌿', 'Sal un momento', 'Cielo amable: 15 minutos afuera cambian el día.');

    return out.slice(0, 6);
  }

  function thought(spec) {
    const pool = THOUGHTS[spec.tone] || THOUGHTS.calm;
    return new Rng(hashString(spec.dayKey + spec.tone)).pick(pool);
  }

  /**
   * Estado de las fuentes de contenido, para decirle al cliente qué hay y qué no.
   * news: 'demo' | 'live' | 'off' (el usuario no quiere) | 'unavailable' (sin red o sin servicio)
   */
  function sources(state) {
    return {
      device: { ok: true, label: 'Análisis en tu dispositivo', detail: 'Clima, cielo, fechas, recordatorios, recomendaciones y animaciones.' },
      cloud: state.cloud === 'ok'
        ? { ok: true, label: 'Director en la nube Seven-bits', detail: 'Decisión creativa con modelo de IA. Solo se envía un resumen sin datos personales.' }
        : { ok: false, label: 'Nube no usada', detail: state.cloud === 'error' ? 'El servicio no respondió: se usó el motor local.' : 'Todo se decidió en el teléfono.' },
      news: {
        demo: { ok: true, label: 'Noticias de demostración', detail: 'Titulares ficticios para enseñar los tonos.' },
        live: { ok: true, label: 'Noticias en vivo', detail: 'Reescritas por la IA en tu tono.' },
        off: { ok: false, label: 'Noticias desactivadas', detail: 'Elegiste una revista sin noticias.' },
        unavailable: { ok: false, label: 'Hoy sin noticias', detail: 'No hay conexión con el servicio de noticias. Tu revista sigue viva con animaciones, recomendaciones y fechas locales.' },
      }[state.news],
    };
  }

  A.Insights = { analyze, thought, sources, THOUGHTS };
})(window.AURA);
