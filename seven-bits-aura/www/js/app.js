/* AURA · Aplicación: orquesta Contexto → Director IA → Motor → Interfaz. */
(function (A) {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const { Rng, createNoise, sleep } = A.util;
  const TONES = A.Narrator.TONES;

  const SCENE_UI = {
    flow:   ['≋', 'Partículas en el viento real'],
    glyphs: ['⌗', 'Hora y ciudad en glifos'],
    aurora: ['◠', 'Shader WebGL + luna real'],
    typo:   ['Aa', 'Letras con física'],
    glass:  ['◌', 'Tu clima en la ventana'],
    neural: ['⋰', 'El pensamiento de la IA'],
    fluid:  ['◍', 'Fluido real: inclina y se vierte'],
    planet: ['◐', 'Tu mundo con el sol de ahora'],
    swarm:  ['⁂', 'Partículas que forman figuras'],
    clouds: ['☁', 'Nubes reales en 3D'],
    phyllo: ['✿', 'Naturaleza · espirales de oro'],
    physarum: ['⟡', 'Naturaleza · moho que teje redes'],
    turing: ['◉', 'Naturaleza · piel de Turing'],
  };
  const SENSOR_UI = {
    gravity: ['Gravedad', 'Inclina el teléfono: la tinta cae hacia donde apuntas. Agítalo para que estalle.'],
    orbit: ['Órbita', 'Inclina el teléfono para rodear la escena en 3D. Arrastra para girarla.'],
    look: ['Mirada', 'Inclina el teléfono para mirar otra parte del cielo.'],
    parallax: ['Profundidad', 'Las capas se mueven a distinta distancia cuando inclinas el teléfono.'],
  };
  const WEATHER_CHIPS = [['', 'Real'], ['clear', 'Despejado'], ['cloudy', 'Nublado'], ['rain', 'Lluvia'], ['storm', 'Tormenta'], ['snow', 'Nieve'], ['fog', 'Niebla']];
  const WEATHER_ICON = { clear: '☀', partly: '⛅', cloudy: '☁', fog: '≋', drizzle: '☂', rain: '☂', snow: '❄', storm: 'ϟ' };

  const state = {
    ctx: null, eff: null, spec: null, env: null, prefs: A.Store.prefs(),
    variant: 0, forceScene: null, caption: 'context', newsIdx: 0, typing: 0, gatheredAt: 0,
    profile: A.Profile.get(), forceLens: [], lensMode: 'auto', themePreview: null, activeTheme: null,
    newsStatus: 'demo', newsItems: [], newsKey: '', cloudStatus: 'none',
  };
  const engine = new A.Engine({ gl: $('#cv-gl'), c2d: $('#cv-2d'), style: $('#cv-style'), fx: $('#cv-fx'), stage: $('#stage') });
  A.Sensors.enabled = state.prefs.settings.gyro !== false; engine.depth = state.prefs.settings.depth != null ? state.prefs.settings.depth : 1;
  engine.mode = state.prefs.settings.quality;

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nowHour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
  const savePrefs = () => A.Store.savePrefs(state.prefs);

  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
  }
  A.UI = A.UI || {};
  A.UI.toast = toast;

  /* Logo: el día del año, en 7 bits. */
  function renderBits(el, value) {
    el.innerHTML = '';
    for (let i = 6; i >= 0; i--) { const b = document.createElement('i'); if ((value >> i) & 1) b.className = 'on'; el.appendChild(b); }
  }
  const dayOfYear = (d) => Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);

  /* ---------- Generación ---------- */
  function buildEnv(spec, eff) {
    const s = state.prefs.settings;
    const tokens = [
      eff.place.city, Math.round(eff.weather.temp) + '°C', eff.weather.label, eff.dayPart, eff.season,
      eff.moon.name, eff.tz, 'tono ' + TONES[spec.tone].name.toLowerCase(), eff.place.countryName,
      'viento ' + eff.weather.compass, spec.moodWord.toLowerCase(), 'seed ' + spec.seed.toString(16),
    ].concat(eff.culture ? [eff.culture.label] : []);
    return {
      spec, palette: spec.palette, params: spec.params, words: spec.words, tokens,
      live: { intensity: s.intensity, speed: s.speed, density: s.density },
      rng: new Rng(spec.seed), noise: createNoise(spec.seed), pointer: { x: 0, y: 0, active: false }, font: spec.typography,
      cfg: sceneCfg(spec.scene), genome: A.Genome.from(eff, spec, state.profile),
      clock: () => A.Narrator.clock(state.ctx.overrides.hour != null ? state.ctx.overrides.hour : nowHour()),
    };
  }

  async function regenerate(opts = {}) {
    state.eff = A.Context.effective(state.ctx);
    state.profile = A.Profile.get();
    state.activeTheme = state.themePreview || A.Themes.active(state.eff, state.profile)[0] || null;
    const p = state.prefs;
    const spec = await A.Director.generate(state.eff, {
      variant: state.variant, tone: p.tone, forceScene: state.forceScene, prefs: p, provider: p.provider, endpoint: p.endpoint,
      profile: state.profile, theme: state.activeTheme, forceLens: state.forceLens,
    });
    state.spec = spec;
    state.cloudStatus = spec.provider === 'remote' ? 'ok' : p.provider === 'remote' ? 'error' : 'none';
    await refreshNews();
    state.env = buildEnv(spec, state.eff);
    applyTheme(spec);
    engine.mount(spec, state.env);
    renderAll();
    if (opts.remember) setTimeout(snapshot, 1800);
  }

  /** Noticias: desactivadas, en vivo desde tu servidor, demo, o "hoy sin noticias" si falla. */
  async function refreshNews() {
    const prof = state.profile, ep = (state.prefs.newsEndpoint || '').trim();
    const key = [state.ctx.dayKey, ep, prof.noticias, state.ctx.place.country].join('|');
    if (key === state.newsKey) return;
    state.newsKey = key;
    if (prof.noticias === 'no') { state.newsStatus = 'off'; state.newsItems = []; return; }
    if (!ep) { state.newsStatus = 'demo'; state.newsItems = A.Narrator.newsFor(prof); return; }
    try {
      const res = await A.util.withTimeout(fetch(ep + (ep.includes('?') ? '&' : '?') + 'country=' + encodeURIComponent(state.ctx.place.country)), 8000);
      if (!res.ok) throw new Error(res.status);
      let items = (await res.json()).filter((n) => n && n.topic && ['kids', 'fun', 'calm', 'serious', 'raw'].every((t) => typeof n[t] === 'string'));
      if (prof.noticias === 'positivas') items = items.filter((n) => n.positive);
      state.newsItems = items; state.newsStatus = items.length ? 'live' : 'unavailable';
    } catch (e) { state.newsItems = []; state.newsStatus = 'unavailable'; }
  }

  async function gatherContext() {
    const overrides = state.ctx ? state.ctx.overrides : {};
    state.ctx = await A.Context.gather({ geo: state.prefs.settings.geo, onStep: splashStep });
    state.ctx.overrides = overrides;
    state.gatheredAt = Date.now();
  }

  function applyTheme(spec) {
    const r = document.documentElement.style;
    r.setProperty('--accent', spec.palette.c2);
    r.setProperty('--accent-2', spec.palette.accent);
    r.setProperty('--grain', String(spec.params.grain + 0.03));
    document.querySelector('meta[name=theme-color]').setAttribute('content', spec.palette.bg0);
    const ty = spec.typography;
    r.setProperty('--display-font', ty.family); r.setProperty('--display-weight', String(ty.weight));
    r.setProperty('--display-case', ty.case); r.setProperty('--display-spacing', ty.spacing); r.setProperty('--display-style', ty.style);
  }

  /* ---------- Render de interfaz ---------- */
  function renderAll() {
    renderChip(); renderCaption(); renderIA(); renderScenes(); renderSceneCfg(); renderTones(); renderNews(); renderLab(); renderSettings(); renderGallery(); renderEstilo();
    $('#btn-rate').classList.toggle('rated', A.Store.ratingOf(state.spec) > 0);
  }

  function renderChip() {
    const e = state.eff; if (!e) return;
    const icon = (e.weather.kind === 'clear' && (e.dayPart === 'noche' || e.dayPart === 'madrugada')) ? '☾' : WEATHER_ICON[e.weather.kind];
    $('#ctx-chip').textContent = `${Math.round(e.weather.temp)}° ${icon}  ${e.place.city} · ${state.env.clock()}`;
  }

  function typeInto(el, text) {
    const id = ++state.typing;
    let i = 0;
    (function step() {
      if (id !== state.typing) return;
      el.innerHTML = esc(text.slice(0, i)) + '<span class="cursor"></span>';
      i += 2;
      if (i <= text.length + 1) setTimeout(step, 16);
      else el.innerHTML = esc(text);
    })();
  }

  function renderCaption() {
    const tone = TONES[state.spec.tone];
    $('#caption').classList.toggle('off', !state.prefs.settings.caption);
    $('#cap-tone').textContent = `${tone.icon} ${tone.name} · ${tone.rating}`;
    const items = state.newsItems;
    const news = items.length ? items[state.newsIdx % items.length] : null;
    if (!news) state.caption = 'context';
    $('#cap-mode').textContent = state.caption === 'news' ? news.topic + (state.newsStatus === 'demo' ? ' · demo' : '') : state.spec.edition;
    const text = state.caption === 'news' ? news[tone.id] : A.Narrator.contextLine(state.eff, tone.id);
    typeInto($('#cap-text'), text);
  }

  function renderIA() {
    const s = state.spec;
    $('#spec-title').textContent = s.title;
    $('#spec-sub').textContent = `Variante #${s.variant} · ${s.provider === 'remote' ? 'modelo remoto' : 'IA en el dispositivo'} · ${s.dayKey}`;
    $('#swatches').innerHTML = ['bg0', 'bg1', 'c1', 'c2', 'accent'].map((k) => `<i style="background:${s.palette[k]}"></i>`).join('');
    const rating = A.Store.ratingOf(s);
    $$('#stars button').forEach((b) => b.classList.toggle('on', +b.dataset.v <= rating));
    const log = $('#reason-log');
    log.innerHTML = '';
    const def = A.Scenes.get(s.scene), dna = def && def.dna && state.env && state.env.genome ? def.dna(state.env.genome) : [];
    s.reasoning.concat(dna).forEach((line, i) => setTimeout(() => {
      const [k, ...rest] = line.split(' · ');
      log.insertAdjacentHTML('beforeend', `<span class="k">${esc(k)}</span> · ${esc(rest.join(' · '))}\n`);
      log.scrollTop = log.scrollHeight;
    }, 70 * i));
    $$('#provider-seg button').forEach((b) => b.classList.toggle('on', b.dataset.v === state.prefs.provider));
    $('#endpoint').hidden = state.prefs.provider !== 'remote';
    $('#endpoint').value = state.prefs.endpoint || '';
  }

  function renderScenes() {
    const grid = $('#scene-grid');
    const card = (id, ico, name, desc, on, cls = '') =>
      `<button class="scene-card ${cls} ${on ? 'on' : ''}" data-scene="${id}"><span class="ico">${ico}</span><b>${name}</b><small>${desc}</small></button>`;
    grid.innerHTML = card('', '✦', 'Automático', 'La IA decide', !state.forceScene, 'auto') +
      Object.keys(SCENE_UI).map((id) => card(id, SCENE_UI[id][0], A.Director.CATALOG[id].name, SCENE_UI[id][1], state.forceScene === id)).join('');
  }

  function renderTones() {
    const allowed = A.Profile.allowedTones(state.profile);
    $('#tone-grid').innerHTML = Object.values(TONES).map((t) =>
      `<button class="tone ${t.id === state.spec.tone ? 'on' : ''} ${allowed.includes(t.id) ? '' : 'locked'}" data-tone="${t.id}"><span class="e">${allowed.includes(t.id) ? t.icon : '🔒'}</span><b>${t.name}</b><small>${t.badge} · ${t.rating}</small></button>`).join('');
  }

  function renderNews() {
    const items = state.newsItems, n = items.length ? items[state.newsIdx % items.length] : null;
    if (!n) {
      const src = A.Insights.sources({ cloud: state.cloudStatus, news: state.newsStatus }).news;
      $('#news-topic').textContent = src.label; $('#news-text').textContent = src.detail; return;
    }
    $('#news-topic').textContent = n.topic;
    $('#news-text').textContent = n[state.spec.tone];
  }

  function renderLab() {
    const o = state.ctx.overrides;
    $('#hour').value = o.hour != null ? o.hour : nowHour();
    $('#hour-val').textContent = o.hour != null ? A.Narrator.clock(o.hour) + ' · ' + state.eff.dayPart : 'real · ' + state.eff.dayPart;
    $('#weather-chips').innerHTML = WEATHER_CHIPS.map(([v, l]) => `<button data-w="${v}" class="${(o.weather || '') === v ? 'on' : ''}">${l}</button>`).join('');
  }

  /** Ajustes propios de cada escena (definidos por la escena) mezclados con lo que guardó el usuario. */
  function sceneCfg(id) {
    const def = A.Scenes.get(id), saved = (state.prefs.sceneCfg || {})[id] || {}, cfg = {};
    for (const c of (def && def.controls) || []) cfg[c.key] = saved[c.key] != null ? saved[c.key] : c.def;
    return cfg;
  }

  function renderSceneCfg() {
    const id = (engine.spec && engine.spec.scene) || state.spec.scene, def = A.Scenes.get(id);
    const [mode, help] = SENSOR_UI[(def && def.sensor) || 'parallax'];
    const cfg = state.env && state.env.spec.scene === id ? state.env.cfg : sceneCfg(id);
    $('#scene-cfg').innerHTML = `<div class="row"><b>${esc(A.Director.CATALOG[id].name)}</b><span class="pill">📱 ${mode}</span></div>
      <p class="muted">${help}</p>` + ((def && def.controls) || []).map((c) =>
      `<label class="slider"><span>${c.label} <b data-v="${c.key}">${(+cfg[c.key]).toFixed(2)}</b></span><input type="range" data-k="${c.key}" min="${c.min}" max="${c.max}" step="${c.step}" value="${cfg[c.key]}"></label>`).join('') +
      ((def && def.controls) ? '<button class="btn small ghost" id="btn-cfg-reset">Valores por defecto</button>' : '');
  }

  function renderSettings() {
    const s = state.prefs.settings;
    for (const k of ['intensity', 'speed', 'density']) { $('#s-' + k).value = s[k]; $('#v-' + k).textContent = '×' + (+s[k]).toFixed(2); }
    $$('#quality-seg button').forEach((b) => b.classList.toggle('on', b.dataset.v === s.quality));
    $('#t-caption').checked = s.caption; $('#t-geo').checked = s.geo;
    $('#t-studio').checked = !!state.prefs.studio; $('#tab-estudio').hidden = !state.prefs.studio;
    $('#news-endpoint').value = state.prefs.newsEndpoint || '';
    $('#t-gyro').checked = s.gyro !== false;
    $('#s-depth').value = s.depth != null ? s.depth : 1; $('#v-depth').textContent = '×' + (+$('#s-depth').value).toFixed(2);
  }

  function renderGallery() {
    const list = A.Store.history();
    $('#gallery').innerHTML = list.length ? list.map((e, i) => `
      <button class="shot" data-i="${i}">
        ${e.thumb ? `<img src="${e.thumb}" alt="">` : `<span class="ph" style="background:linear-gradient(160deg,${e.palette.c1},${e.palette.bg0})"></span>`}
        <div><b>${esc(e.title)}</b>${esc(e.dayKey)} · #${e.variant}<br><span class="st">${'★'.repeat(e.rating)}${'☆'.repeat(5 - e.rating)}</span></div>
      </button>`).join('') : '<p class="muted">Aún no hay obras guardadas.</p>';
  }

  function renderEstilo() {
    const s = state.spec, sw = (p) => ['bg1', 'c1', 'c2', 'accent'].map((k) => `<i style="background:${p[k]}"></i>`).join('');
    $('#edition-card').innerHTML = `<div class="swatches">${sw(s.palette)}</div>
      <div><b class="display-font">${esc(s.edition)}</b><small class="muted"> ${esc(s.lens.era)} · ${esc(s.lens.origin)}</small><p class="muted small">${esc(s.lens.desc)}</p></div>`;
    $$('#lens-mode button').forEach((b) => b.classList.toggle('on', b.dataset.v === state.lensMode));
    $('#lens-grid').innerHTML = A.Styles.LENSES.map((l) => {
      const f = l.font, today = s.lens.id === l.id || (s.lens2 && s.lens2.id === l.id);
      return `<button class="lens ${state.forceLens.includes(l.id) ? 'on' : ''} ${today ? 'today' : ''}" data-lens="${l.id}">
        <span class="lsw">${sw(l.palettes[0])}</span>
        <b style="font-family:${f.family};font-weight:${f.weight};text-transform:${f.case};letter-spacing:${f.spacing};font-style:${f.style}">${esc(l.name)}</b>
        <small>${esc(l.era)} · ${esc(l.origin)}</small></button>`;
    }).join('');
  }

  let sceneTimer;
  /** Cambia solo la escena (con fundido) conservando la edición del día. La usa la Revista. */
  function showScene(id) {
    if (!state.spec || !A.Director.CATALOG[id] || (engine.spec && engine.spec.scene === id)) return;
    const st = $('#stage'); st.classList.add('fade');
    clearTimeout(sceneTimer);
    sceneTimer = setTimeout(() => {
      const s = Object.assign({}, state.spec, { scene: id, sceneName: A.Director.CATALOG[id].name });
      engine.mount(s, buildEnv(s, state.eff));
      st.classList.remove('fade');
    }, 280);
  }

  function previewTheme(theme) { state.themePreview = theme; return regenerate(); }

  function openOnboarding() {
    const ob = $('#onboard'); ob.classList.add('open'); ob.setAttribute('aria-hidden', 'false');
    A.UI.renderProfileForm($('#onboard-form'), onProfileSaved, { intro: true });
  }
  async function onProfileSaved(p) {
    state.profile = p;
    state.prefs.tone = A.Profile.resolveTone((A.Profile.PERSONAS[p.persona] || {}).tone, p);
    state.prefs.settings.caption = p.texto !== 'minimo';
    savePrefs();
    const ob = $('#onboard'); ob.classList.remove('open'); ob.setAttribute('aria-hidden', 'true');
    state.newsKey = '';
    await regenerate({ remember: true });
    toast(`Tu AURA está lista: edición ${state.spec.edition} ✦`);
    if (p.texto === 'revista') setTimeout(() => A.UI.openMagazine(A.app), 900);
  }

  /* ---------- Acciones ---------- */
  function snapshot() {
    if (!state.spec) return;
    let thumb = null;
    try { const src = engine.composite(150 / engine.W, false); thumb = src.toDataURL('image/jpeg', 0.72); } catch (e) { /* lienzo no exportable */ }
    A.Store.remember(state.spec, thumb);
    renderGallery();
  }

  async function exportWallpaper() {
    const c = engine.composite(1, true);
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    if (!blob) return toast('No se pudo exportar');
    const name = `aura-${state.spec.dayKey}-${state.spec.scene}-${state.spec.variant}.png`;
    snapshot();
    try {
      const file = new File([blob], name, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'AURA · Seven-bits' });
        return;
      }
    } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Fondo guardado ✦ ' + c.width + '×' + c.height);
  }

  function rate(stars) {
    A.Store.remember(state.spec, null);
    const bias = A.Store.rate(state.spec, stars);
    $$('#stars button').forEach((b) => b.classList.toggle('on', +b.dataset.v <= stars));
    $('#btn-rate').classList.add('rated');
    snapshot();
    const sign = bias >= 0 ? '+' : '';
    toast(stars >= 4 ? `La IA recordará que amas «${state.spec.sceneName}» (${sign}${bias.toFixed(2)})`
      : stars <= 2 ? `Entendido: menos «${state.spec.sceneName}» (${sign}${bias.toFixed(2)})`
      : `Valoración guardada (${sign}${bias.toFixed(2)})`);
  }

  const panel = $('#panel');
  function openPanel(tab) {
    panel.classList.add('open'); panel.setAttribute('aria-hidden', 'false');
    if (tab) selectTab(tab);
  }
  function closePanel() { panel.classList.remove('open'); panel.setAttribute('aria-hidden', 'true'); }
  function selectTab(tab) {
    $$('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    $$('.tab-body').forEach((b) => b.classList.toggle('on', b.dataset.body === tab));
    if (tab === 'ia') renderIA();
    if (tab === 'perfil') A.UI.renderProfileForm($('#profile-form'), (p) => { onProfileSaved(p); toast('Perfil actualizado'); });
    if (tab === 'estudio') A.UI.renderStudio($('#studio'), A.app);
  }

  function setWall(on) {
    document.body.classList.toggle('wall', on);
    closePanel();
    if (on) toast('Modo fondo · doble toque para salir');
  }

  let debounceT;
  const debounce = (fn, ms = 220) => { clearTimeout(debounceT); debounceT = setTimeout(fn, ms); };

  function bindUI() {
    $('#btn-panel').onclick = () => (panel.classList.contains('open') ? closePanel() : openPanel());
    $('#btn-mag').onclick = () => { closePanel(); A.UI.openMagazine(A.app); };
    $('#lens-mode').onclick = async (e) => {
      const v = e.target.dataset.v; if (!v) return;
      state.lensMode = v;
      if (v === 'auto') { state.forceLens = []; await regenerate(); }
      else if (v === 'one') state.forceLens = state.forceLens.slice(0, 1);
      renderEstilo();
    };
    $('#lens-grid').onclick = async (e) => {
      const b = e.target.closest('[data-lens]'); if (!b) return;
      const id = b.dataset.lens;
      if (state.lensMode === 'auto') state.lensMode = 'one';
      if (state.lensMode === 'one') state.forceLens = [id];
      else state.forceLens = state.forceLens.includes(id) ? state.forceLens.filter((x) => x !== id) : state.forceLens.concat(id).slice(-2);
      await regenerate();
      toast('Edición: ' + state.spec.edition);
    };
    $('#t-studio').onchange = (e) => { state.prefs.studio = e.target.checked; savePrefs(); renderSettings(); if (e.target.checked) toast('Modo Estudio activo: pestaña «Estudio»'); };
    $('#news-endpoint').onchange = async (e) => { state.prefs.newsEndpoint = e.target.value.trim(); savePrefs(); state.newsKey = ''; await refreshNews(); renderCaption(); renderNews(); };
    $('#panel-grip').onclick = closePanel;
    $('#btn-wall').onclick = () => setWall(true);
    $('#btn-regen').onclick = async () => { state.variant++; await regenerate({ remember: true }); toast(`Variante #${state.variant} · ${state.spec.title}`); };
    $('#btn-save').onclick = exportWallpaper;
    $('#btn-rate').onclick = () => openPanel('ia');
    $('#caption').onclick = () => { state.caption = state.caption === 'news' ? 'context' : 'news'; renderCaption(); };
    $('#ctx-chip').onclick = () => openPanel('ia');

    // Doble toque para salir del modo fondo; un toque cierra el panel.
    let lastTap = 0;
    $('#stage').addEventListener('pointerup', () => {
      const now = Date.now();
      if (document.body.classList.contains('wall') && now - lastTap < 320) setWall(false);
      lastTap = now;
      if (panel.classList.contains('open')) closePanel();
    });

    $$('.tabs button').forEach((b) => { b.onclick = () => selectTab(b.dataset.tab); });
    $('#stars').onclick = (e) => { const v = e.target.dataset && e.target.dataset.v; if (v) rate(+v); };

    $('#provider-seg').onclick = (e) => {
      const v = e.target.dataset.v; if (!v) return;
      state.prefs.provider = v; savePrefs(); renderIA();
      if (v === 'remote' && !state.prefs.endpoint) toast('Indica el endpoint de tu Director remoto');
    };
    $('#endpoint').onchange = (e) => { state.prefs.endpoint = e.target.value.trim(); savePrefs(); };
    $('#btn-reanalyze').onclick = async () => { toast('Re-analizando contexto…'); await gatherContext(); await regenerate({ remember: true }); selectTab('ia'); };

    $('#scene-grid').onclick = async (e) => {
      const c = e.target.closest('[data-scene]'); if (!c) return;
      state.forceScene = c.dataset.scene || null; await regenerate({ remember: true });
    };
    $('#tone-grid').onclick = async (e) => {
      const c = e.target.closest('[data-tone]'); if (!c) return;
      if (!A.Profile.allowedTones(state.profile).includes(c.dataset.tone)) return toast('Tono bloqueado por la edad del perfil');
      state.prefs.tone = c.dataset.tone; savePrefs(); await regenerate();
    };
    $('#btn-news-next').onclick = () => { state.newsIdx = (state.newsIdx + 1) % Math.max(1, state.newsItems.length); renderNews(); if (state.caption === 'news') renderCaption(); };
    $('#btn-news-caption').onclick = () => { if (!state.newsItems.length) return toast('Hoy sin noticias: la revista sigue con contenido local'); state.caption = 'news'; state.prefs.settings.caption = true; savePrefs(); renderCaption(); closePanel(); };

    $('#hour').oninput = (e) => {
      state.ctx.overrides.hour = +e.target.value;
      $('#hour-val').textContent = A.Narrator.clock(+e.target.value);
      debounce(() => regenerate());
    };
    $('#btn-hour-real').onclick = () => { delete state.ctx.overrides.hour; regenerate(); };
    $('#weather-chips').onclick = (e) => {
      const w = e.target.dataset && e.target.dataset.w; if (w === undefined) return;
      if (w) state.ctx.overrides.weather = w; else delete state.ctx.overrides.weather;
      regenerate();
    };

    for (const k of ['intensity', 'speed', 'density']) {
      $('#s-' + k).oninput = (e) => {
        const v = +e.target.value; state.prefs.settings[k] = v; state.env.live[k] = v;
        $('#v-' + k).textContent = '×' + v.toFixed(2);
        if (k === 'density') debounce(() => engine.rebuild(), 250);
        debounce2(savePrefs);
      };
    }
    $('#quality-seg').onclick = (e) => {
      const v = e.target.dataset.v; if (!v) return;
      state.prefs.settings.quality = v; engine.mode = v; engine.quality = 1; savePrefs(); engine.resize(); renderSettings();
    };
    $('#t-caption').onchange = (e) => { state.prefs.settings.caption = e.target.checked; savePrefs(); renderCaption(); };
    $('#t-geo').onchange = async (e) => {
      state.prefs.settings.geo = e.target.checked; savePrefs();
      if (e.target.checked) { toast('Pidiendo ubicación…'); await gatherContext(); await regenerate(); toast(`Ubicación: ${state.ctx.place.city} (${state.ctx.place.source})`); }
    };

    $('#gallery').onclick = async (e) => {
      const c = e.target.closest('[data-i]'); if (!c) return;
      const item = A.Store.history()[+c.dataset.i];
      state.variant = item.variant; state.forceScene = item.scene; state.prefs.tone = item.tone; savePrefs();
      await regenerate();
      toast(item.dayKey === state.ctx.dayKey ? 'Obra restaurada' : `Obra del ${item.dayKey} recreada con el clima de hoy`);
    };
    $('#btn-clear').onclick = () => { A.Store.clear(); renderGallery(); renderIA(); toast('Memoria borrada: la IA empieza de cero'); };

    $('#scene-cfg').oninput = (e) => {
      const k = e.target.dataset && e.target.dataset.k; if (!k) return;
      const id = engine.spec.scene, v = +e.target.value;
      state.env.cfg[k] = v;                                   // en vivo, sin regenerar
      (state.prefs.sceneCfg[id] = state.prefs.sceneCfg[id] || {})[k] = v;
      $(`#scene-cfg [data-v="${k}"]`).textContent = v.toFixed(2);
      debounce2(savePrefs);
    };
    $('#scene-cfg').onclick = (e) => {
      if (e.target.id !== 'btn-cfg-reset') return;
      const id = engine.spec.scene; delete state.prefs.sceneCfg[id]; savePrefs();
      Object.assign(state.env.cfg, sceneCfg(id)); renderSceneCfg();
    };
    $('#t-gyro').onchange = async (e) => {
      state.prefs.settings.gyro = e.target.checked; A.Sensors.enabled = e.target.checked; savePrefs();
      if (e.target.checked && A.Sensors.needsPermission()) { const ok = await A.Sensors.enable(); if (!ok) toast('Sin permiso de movimiento: se usará una deriva suave'); }
    };
    $('#s-depth').oninput = (e) => {
      const v = +e.target.value; state.prefs.settings.depth = v; engine.depth = v;
      $('#v-depth').textContent = '×' + v.toFixed(2); debounce2(savePrefs);
    };
    // Diseño: la obra manda. Sin tocar la pantalla 7 s, la interfaz se retira; un toque la devuelve.
    let idleT = 0;
    const wake = () => {
      document.body.classList.remove('idle'); clearTimeout(idleT);
      idleT = setTimeout(() => { if (!window.AURA_NO_IDLE && !document.querySelector('#panel.open, #mag.open, #onboard.open')) document.body.classList.add('idle'); }, 7000);
    };
    ['pointerdown', 'keydown'].forEach((ev) => window.addEventListener(ev, wake, { passive: true }));
    wake();
    $('#btn-recenter').onclick = () => { A.Sensors.recenter(); toast('Inclinación recentrada'); };
    // iOS pide permiso de movimiento tras un toque: lo solicitamos en el primero
    $('#stage').addEventListener('pointerdown', function ask() {
      $('#stage').removeEventListener('pointerdown', ask);
      if (state.prefs.settings.gyro !== false && A.Sensors.needsPermission()) A.Sensors.enable();
    });

    let fpsT = 0;
    const SRC = { gyro: 'giroscopio activo', pointer: 'ratón', auto: 'deriva automática (sin giroscopio)' };
    engine.onFps = (fps) => {
      const n = performance.now(); if (n - fpsT < 1000) return; fpsT = n;
      $('#sensor-src').textContent = 'Fuente: ' + SRC[A.Sensors.source];
      $('#perf').textContent = `${fps.toFixed(0)} fps · ${engine.W}×${engine.H} · dpr ${engine.curDpr.toFixed(2)} · calidad ${engine.mode}${engine.mode === 'auto' ? ' ' + Math.round(engine.quality * 100) + '%' : ''}`;
    };

    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (e.key === 'r') $('#btn-regen').click();
      if (e.key === 'w') setWall(!document.body.classList.contains('wall'));
      if (e.key === 'd') $('#btn-panel').click();
      if (e.key === 'm') $('#btn-mag').click();
      if (e.key === 'Escape') { closePanel(); setWall(false); if ($('#mag').classList.contains('open')) A.UI.closeMagazine(A.app); }
    });
  }
  let debounceT2;
  const debounce2 = (fn) => { clearTimeout(debounceT2); debounceT2 = setTimeout(fn, 400); };

  /* Reloj, nueva obra a medianoche y clima vivo. */
  async function tick() {
    renderChip();
    const now = new Date();
    const key = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    if (key !== state.ctx.dayKey) {
      state.variant = 0; state.forceScene = null;
      await gatherContext(); await regenerate({ remember: true });
      toast('Nuevo día, nueva obra ✦');
    } else if (Date.now() - state.gatheredAt > 30 * 60e3) {
      const before = state.ctx.weather.kind;
      await gatherContext();
      if (state.ctx.weather.kind !== before) { await regenerate(); toast('El clima cambió: la obra también'); }
    }
  }

  /* ---------- Splash y arranque ---------- */
  const splash = $('#splash'), splashLines = [];
  let splashDone = false;
  function splashStep(msg) {
    if (splashDone) return;
    splashLines.push('› ' + msg);
    $('#splash-log').textContent = splashLines.slice(-7).join('\n');
  }
  function hideSplash() { if (splashDone) return; splashDone = true; splash.classList.add('gone'); }

  async function boot() {
    renderBits($('#brand-bits'), dayOfYear(new Date()) % 128);
    bindUI();
    splashStep('Despertando al Director IA…');
    const t0 = performance.now();
    await gatherContext();
    splashStep('Componiendo la obra de hoy…');
    await regenerate({ remember: true });
    splashStep(`Listo: «${state.spec.title}»`);
    splash.classList.add('ready');
    splash.addEventListener('click', hideSplash);
    await sleep(Math.max(600, 2600 - (performance.now() - t0)));
    hideSplash();
    setInterval(tick, 30000);
    setInterval(() => A.Reminders.due().forEach((r) => { toast('⏰ ' + r.text); A.Reminders.notify(r); }), 20000);
    if (!state.profile.complete) setTimeout(openOnboarding, 700);
  }

  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !window.Capacitor) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  A.app = { state, engine, regenerate, showScene, previewTheme, rate, savePrefs, openOnboarding };
  boot().catch((e) => { console.error(e); splashStep('Error: ' + e.message); });
})(window.AURA);
