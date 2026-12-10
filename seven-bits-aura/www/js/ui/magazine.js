/* AURA · Revista digital animada.
 * Cada página tiene su propia escena viva de fondo; la tipografía y el color vienen
 * de la edición del día (estilo + contexto). Desliza hacia arriba para pasar página. */
(function (A) {
  'use strict';
  A.UI = A.UI || {};
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hm = (h) => { const H = Math.floor(h), M = Math.round((h - H) * 60) % 60; return String(H).padStart(2, '0') + ':' + String(M).padStart(2, '0'); };
  const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;
  let observer = null;

  function srcBadge(kind) {
    return kind === 'device' ? '<span class="src dev">📱 En tu dispositivo</span>'
      : kind === 'cloud' ? '<span class="src cld">☁️ Nube Seven-bits</span>'
      : kind === 'curated' ? '<span class="src cur">✓ Curado por Seven-bits</span>' : '';
  }

  function pages(app) {
    const s = app.state, spec = s.spec, e = s.eff, w = e.weather, prof = s.profile;
    const tone = A.Narrator.TONES[spec.tone];
    const now = new Date();
    const issue = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 864e5);
    const events = A.Calendar.upcoming(now, e.place.country, prof.calendario, 40);
    const rems = A.Reminders.upcoming(now, 30);
    const insights = A.Insights.analyze(e, prof, spec, events, rems);
    const src = A.Insights.sources({ cloud: s.cloudStatus, news: s.newsStatus });
    const news = s.newsItems || [];
    const theme = s.activeTheme;
    const wetScene = ['rain', 'drizzle', 'storm', 'snow', 'fog'].includes(w.kind) ? 'glass' : 'clouds';

    return [
      { id: 'portada', scene: spec.scene, html: `
        <div class="kicker rv">AURA · Nº ${issue} · ${esc(now.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' }))}</div>
        <h1 class="display rv">${esc(spec.moodWord)}</h1>
        <p class="lede rv">Edición <b>${esc(spec.edition)}</b><br>${esc(e.place.city)}, ${esc(e.place.countryName)}</p>
        <div class="meta-row rv"><span>${Math.round(w.temp)}° ${esc(w.label)}</span><span>${esc(e.dayPart)}</span><span>${esc(e.moon.name)}</span></div>
        <p class="swipe rv">Desliza ↑</p>` },

      { id: 'cielo', scene: wetScene, html: `
        <div class="kicker rv">01 · Tu cielo</div>
        <h2 class="display sm rv">${Math.round(w.temp)}°</h2>
        <p class="lede rv">${esc(cap(w.label))} en ${esc(e.place.city)}. Viento ${Math.round(w.windSpeed)} km/h del ${esc(w.compass)}.</p>
        <div class="stats rv">
          <div><small>Amanecer</small><b>${hm(w.sunrise)}</b></div>
          <div><small>Ocaso</small><b>${hm(w.sunset)}</b></div>
          <div><small>Luna</small><b>${Math.round(e.moon.illumination * 100)}%</b></div>
        </div>
        <div class="bar rv"><i style="width:${Math.round(e.moon.illumination * 100)}%"></i></div>
        ${srcBadge('device')}${w.simulated ? '<span class="src warn">Clima sintetizado (sin conexión)</span>' : ''}` },

      { id: 'tema', scene: theme && theme.proposal ? theme.proposal.scene : 'typo', html: theme ? `
        <div class="kicker rv">02 · Tema del día</div>
        <h2 class="display sm rv">${esc(theme.proposal.headline)}</h2>
        <p class="lede rv">${esc(theme.proposal.deck)}</p>
        ${srcBadge('curated')}` : `
        <div class="kicker rv">02 · Tu estilo de hoy</div>
        <h2 class="display sm rv">${esc(spec.lens.name)}</h2>
        <p class="lede rv">${esc(spec.lens.desc)}</p>
        <p class="rv muted">${esc(spec.lens.era)} · ${esc(spec.lens.origin)}${spec.lens2 ? ` · fusionado con ${esc(spec.lens2.name)}` : ''}</p>
        <p class="rv small muted">Hoy no hay un tema curado vigente: la IA eligió el estilo por tu perfil y tu contexto.</p>
        ${srcBadge('device')}` },

      { id: 'noticias', dense: true, scene: 'neural', html: `
        <div class="kicker rv">03 · El mundo, en tono ${esc(tone.name)}</div>
        ${news.length ? news.slice(0, 3).map((n) => `
          <article class="story rv"><span class="pill">${esc(n.topic)}</span>${s.newsStatus === 'demo' ? '<span class="pill warn">Demo</span>' : ''}<p>${esc(n[spec.tone])}</p></article>`).join('')
          : `<div class="notice rv"><b>${esc(src.news.label)}</b><p>${esc(src.news.detail)}</p></div>`}
        ${s.newsStatus === 'live' ? srcBadge('cloud') : ''}` },

      { id: 'agenda', dense: true, scene: 'planet', html: `
        <div class="kicker rv">04 · Fechas y recordatorios</div>
        <ul class="events rv">${events.slice(0, 6).map((ev) => `<li><span class="em">${ev.emoji}</span><div><b>${esc(ev.name)}</b><small>${esc(A.Calendar.CAT_LABEL[ev.cat])} · ${ev.daysLeft === 0 ? 'hoy' : 'en ' + ev.daysLeft + ' d'} · ${esc(A.Calendar.fmt(ev.date))}</small></div></li>`).join('') || '<li class="muted">Sin fechas en tus calendarios elegidos.</li>'}</ul>
        <ul class="events rems rv">${rems.map(({ r, when }) => `<li><span class="em">⏰</span><div><b>${esc(r.text)}</b><small>${esc(when.toLocaleString('es', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))} · ${A.Reminders.REPEAT[r.repeat]}</small></div><button class="x" data-del="${r.id}" aria-label="Borrar">✕</button></li>`).join('')}</ul>
        <form class="rem-form rv">
          <input class="field" name="text" maxlength="140" placeholder="Nuevo recordatorio…" required>
          <div class="row2"><input class="field" name="at" type="datetime-local" required>
          <select class="field" name="repeat">${Object.entries(A.Reminders.REPEAT).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
          <button class="btn small">Añadir</button> <button type="button" class="btn small ghost" data-notify>Activar avisos</button>
        </form>
        ${srcBadge('device')}` },

      { id: 'para-ti', dense: true, scene: 'fluid', html: `
        <div class="kicker rv">05 · Para ti</div>
        <div class="cards">${insights.map((c) => `<div class="icard rv"><span class="em">${c.icon}</span><div><b>${esc(c.title)}</b><p>${esc(c.text)}</p></div></div>`).join('') || '<p class="muted rv">Hoy todo está en calma. Disfruta tu fondo.</p>'}</div>
        <blockquote class="thought rv">${esc(A.Insights.thought(spec))}</blockquote>
        ${srcBadge('device')}` },

      { id: 'creditos', dense: true, scene: 'swarm', html: `
        <div class="kicker rv">06 · Cómo se hizo esta edición</div>
        <ul class="sources rv">${['device', 'cloud', 'news'].map((k) => `<li class="${src[k].ok ? 'ok' : 'no'}"><b>${src[k].ok ? '●' : '○'} ${esc(src[k].label)}</b><small>${esc(src[k].detail)}</small></li>`).join('')}</ul>
        <pre class="log small rv">${spec.reasoning.slice(-7).map(esc).join('\n')}</pre>
        <p class="small muted rv">Tu perfil vive solo en este teléfono. Semilla 0x${spec.seed.toString(16).toUpperCase()}: esta edición es única.</p>
        <div class="stars rv" data-mag-rate>${[1, 2, 3, 4, 5].map((v) => `<button data-v="${v}" class="${v <= A.Store.ratingOf(spec) ? 'on' : ''}">★</button>`).join('')}</div>` },
    ];
  }

  /** Ajusta titulares de una línea al ancho disponible: nunca cortar una palabra a la mitad. */
  function fitDisplays(root) {
    root.querySelectorAll('.display:not(.sm)').forEach((el) => {
      el.style.fontSize = '';
      let size = parseFloat(getComputedStyle(el).fontSize);
      while (el.scrollWidth > el.clientWidth + 1 && size > 24) { size -= 2; el.style.fontSize = size + 'px'; }
    });
  }

  A.UI.openMagazine = function (app) {
    const root = document.getElementById('mag');
    const list = pages(app);
    root.querySelector('.mag-scroll').innerHTML = list.map((p, i) => `<section class="page ${p.dense ? 'dense' : ''}" data-i="${i}" data-scene="${p.scene}"><div class="page-in">${p.html}</div></section>`).join('');
    root.querySelector('.mag-dots').innerHTML = list.map((p, i) => `<i data-i="${i}"></i>`).join('');
    root.classList.add('open'); root.setAttribute('aria-hidden', 'false');
    document.body.classList.add('reading');
    root.querySelector('.mag-scroll').scrollTop = 0;
    fitDisplays(root);

    if (observer) observer.disconnect();
    observer = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        const sec = en.target;
        sec.classList.add('in');
        root.querySelectorAll('.mag-dots i').forEach((d) => d.classList.toggle('on', d.dataset.i === sec.dataset.i));
        app.showScene(sec.dataset.scene);
      }
    }, { root: root.querySelector('.mag-scroll'), threshold: 0.55 });
    root.querySelectorAll('.page').forEach((p) => observer.observe(p));

    root.onclick = async (e) => {
      if (e.target.closest('.mag-close')) return A.UI.closeMagazine(app);
      const del = e.target.closest('[data-del]');
      if (del) { A.Reminders.remove(del.dataset.del); del.closest('li').remove(); return; }
      if (e.target.closest('[data-notify]')) { const r = await A.Reminders.askPermission(); A.UI.toast(r === 'granted' ? 'Avisos activados' : r === 'unsupported' ? 'Este navegador no soporta avisos: se mostrarán dentro de AURA' : 'Avisos no permitidos: se mostrarán dentro de AURA'); return; }
      const star = e.target.closest('[data-mag-rate] button');
      if (star) { app.rate(+star.dataset.v); star.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', +b.dataset.v <= +star.dataset.v)); }
    };
    const form = root.querySelector('.rem-form');
    const d = new Date(Date.now() + 3600e3); d.setMinutes(0, 0, 0);
    form.at.value = new Date(d.getTime() - d.getTimezoneOffset() * 60e3).toISOString().slice(0, 16);
    form.onsubmit = (e) => {
      e.preventDefault();
      A.Reminders.add(form.text.value, form.at.value, form.repeat.value);
      A.UI.toast('Recordatorio guardado en tu dispositivo');
      A.UI.openMagazine(app);
      root.querySelector('.page[data-i="4"]').scrollIntoView();
    };
  };

  A.UI.closeMagazine = function (app) {
    const root = document.getElementById('mag');
    root.classList.remove('open'); root.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('reading');
    if (observer) observer.disconnect();
    app.showScene(app.state.spec.scene);
  };
})(window.AURA);
