/* AURA · Temas curados (Estudio).
 * Flujo editorial con un humano en el circuito:
 *    borrador ──(IA propone)──► propuesta ──(curador valida)──► aprobado │ rechazado
 * SOLO los temas aprobados llegan a los usuarios. Se pueden sincronizar desde tu
 * servidor (GET {url} → lista JSON) y exportar/importar como JSON. */
(function (A) {
  'use strict';
  const KEY = 'aura.themes.v1';
  const STATUS = { borrador: 'Borrador', propuesta: 'Propuesta de la IA', aprobado: 'Aprobado', rechazado: 'Rechazado' };
  const AUDIENCE = { todos: 'Todo público', teen: '13+', adulto: '18+' };

  const list = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } };
  const write = (l) => { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) { /* sin almacenamiento */ } };
  const get = (id) => list().find((t) => t.id === id);

  function save(theme) {
    const l = list(), i = l.findIndex((t) => t.id === theme.id);
    theme.updated = Date.now();
    if (i >= 0) l[i] = theme; else l.unshift(theme);
    write(l); return theme;
  }
  function create(fields) {
    return save(Object.assign({
      id: A.util.uid(), title: '', brief: '', audience: 'todos', from: '', to: '', regions: '', priority: 1,
      status: 'borrador', proposal: null, reviewNote: '', created: Date.now(),
    }, fields));
  }
  function remove(id) { write(list().filter((t) => t.id !== id)); }
  function setStatus(id, status, note = '') {
    const t = get(id); if (!t) return null;
    if (status === 'aprobado' && !t.proposal) throw new Error('Un tema necesita una propuesta antes de aprobarse');
    t.status = status; t.reviewNote = note; t.reviewedAt = Date.now();
    return save(t);
  }

  /** Temas aprobados vigentes hoy, para este país y esta edad. */
  function active(ctx, profile) {
    const today = ctx.dayKey, ageRank = { menor: 0, teen: 1, adulto: 2 }[profile.edad] ?? 2;
    const audRank = { todos: 0, teen: 1, adulto: 2 };
    return list().filter((t) => t.status === 'aprobado' && t.proposal &&
      (!t.from || t.from <= today) && (!t.to || t.to >= today) &&
      (!t.regions || t.regions.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean).includes(ctx.place.country)) &&
      (audRank[t.audience] ?? 0) <= ageRank)
      .sort((a, b) => (b.priority || 1) - (a.priority || 1));
  }

  /* ---------- Propuesta local (sin red) ---------- */
  const RULES = [
    [['navidad', 'posada', 'nochebuena', 'invierno', 'nieve', 'regalo'], { lens: 'deco', scene: 'glass', word: 'NAVIDAD' }],
    [['muertos', 'ofrenda', 'cempasúchil', 'calavera', 'catrina'], { lens: 'popular_mx', scene: 'typo', word: 'OFRENDA' }],
    [['mar', 'océano', 'playa', 'agua', 'ola', 'lluvia'], { lens: 'ukiyoe', scene: 'glass', word: 'MAREA' }],
    [['tecnolog', ' ia ', 'inteligencia', 'código', 'futuro', 'robot', 'startup'], { lens: 'synthwave', scene: 'neural', word: 'FUTURO' }],
    [['amor', 'valentín', 'amistad', 'pareja'], { lens: 'pop', scene: 'typo', word: 'AMOR' }],
    [['música', 'concierto', 'festival', 'baile'], { lens: 'psicodelia', scene: 'flow', word: 'RITMO' }],
    [['ciencia', 'espacio', 'estrella', 'luna', 'planeta', 'eclipse'], { lens: 'zen', scene: 'aurora', word: 'COSMOS' }],
    [['naturaleza', 'bosque', 'monarca', 'primavera', 'planta', 'tierra'], { lens: 'nouveau', scene: 'flow', word: 'RAÍZ' }],
    [['arte', 'museo', 'diseño', 'arquitectura'], { lens: 'bauhaus', scene: 'typo', word: 'FORMA' }],
    [['deporte', 'mundial', 'fútbol', 'futbol', 'maratón', 'olímpic'], { lens: 'constructivismo', scene: 'flow', word: 'GOL' }],
    [['calma', 'bienestar', 'meditación', 'descanso', 'salud'], { lens: 'zen', scene: 'aurora', word: 'RESPIRA' }],
    [['tradición', 'textil', 'andes', 'artesanía', 'pueblo'], { lens: 'andino', scene: 'typo', word: 'TRAMA' }],
    [['negocio', 'finanzas', 'empresa', 'lanzamiento', 'producto'], { lens: 'suizo', scene: 'neural', word: 'IMPULSO' }],
  ];

  function proposeLocal(theme) {
    const text = (' ' + theme.title + ' ' + theme.brief + ' ').toLowerCase();
    const hits = RULES.map(([keys, out]) => ({ out, n: keys.filter((k) => text.includes(k)).length })).filter((h) => h.n).sort((a, b) => b.n - a.n);
    const pick = hits[0] ? hits[0].out : { lens: 'bauhaus', scene: 'typo', word: (theme.title.split(/\s+/)[0] || 'AURA').toUpperCase().slice(0, 10) };
    const lens = A.Styles.BY_ID[pick.lens];
    const tone = theme.audience === 'todos' ? 'fun' : 'calm';
    const first = (theme.brief.split(/(?<=[.!?])\s/)[0] || theme.brief).trim();
    return {
      provider: 'local', lens: pick.lens, scene: pick.scene, tone, moodWord: pick.word,
      headline: theme.title, deck: first.slice(0, 180),
      rationale: [
        `palabras clave → estilo «${lens.name}» (${lens.era})`,
        `escena «${A.Director.CATALOG[pick.scene].name}» por afinidad con el tema`,
        `público ${AUDIENCE[theme.audience]} → tono base ${A.Narrator.TONES[tone].name}`,
        'borrador local: para redacción creativa usa el Director remoto (LLM)',
      ],
    };
  }

  async function proposeRemote(theme, endpoint) {
    const res = await A.util.withTimeout(fetch(endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: theme.title, brief: theme.brief, audience: theme.audience, lenses: A.Styles.LENSES.map((l) => l.id), scenes: Object.keys(A.Director.CATALOG) }),
    }), 20000);
    if (!res.ok) throw new Error('propuesta remota ' + res.status);
    const p = await res.json();
    if (!A.Styles.BY_ID[p.lens] || !A.Director.CATALOG[p.scene]) throw new Error('propuesta inválida');
    return Object.assign({ provider: 'remote' }, p);
  }

  async function propose(id, endpoint) {
    const t = get(id); if (!t) throw new Error('tema no encontrado');
    let p;
    if (endpoint) {
      try { p = await proposeRemote(t, endpoint); } catch (e) { p = proposeLocal(t); p.rationale.unshift('aviso · IA remota no disponible (' + e.message + ')'); }
    } else p = proposeLocal(t);
    t.proposal = p; t.status = 'propuesta';
    return save(t);
  }

  /** Trae temas APROBADOS desde tu servidor. Nunca acepta otros estados. */
  async function syncRemote(url) {
    const res = await A.util.withTimeout(fetch(url), 8000);
    if (!res.ok) throw new Error('sync ' + res.status);
    const remote = (await res.json()).filter((t) => t && t.id && t.status === 'aprobado' && t.proposal);
    const l = list().filter((t) => !remote.some((r) => r.id === t.id));
    write(remote.map((t) => Object.assign(t, { source: 'servidor' })).concat(l));
    return remote.length;
  }

  const exportJSON = () => JSON.stringify(list(), null, 2);
  function importJSON(text) {
    const incoming = JSON.parse(text);
    if (!Array.isArray(incoming)) throw new Error('se esperaba una lista');
    incoming.forEach((t) => t && t.id && save(t));
    return incoming.length;
  }

  A.Themes = { STATUS, AUDIENCE, list, get, create, save, remove, setStatus, active, propose, proposeLocal, syncRemote, exportJSON, importJSON };
})(window.AURA);
