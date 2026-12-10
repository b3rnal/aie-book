/* AURA · Memoria local: historial diario, valoraciones y preferencias aprendidas.
 * Interfaz pequeña y síncrona para poder sustituirla por un backend (Firestore, Supabase…)
 * cuando el sistema de valoración pase a ser global. */
(function (A) {
  'use strict';
  const { clamp } = A.util;
  const K_HIST = 'aura.history.v1', K_PREFS = 'aura.prefs.v1';
  const MAX_HISTORY = 40;

  const read = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

  const DEFAULT_PREFS = {
    sceneBias: {}, ratings: 0, tone: 'calm', provider: 'local', endpoint: '',
    settings: { intensity: 1, speed: 1, density: 1, quality: 'auto', caption: true, geo: false, gyro: true, depth: 1 },
    sceneCfg: {},
  };

  function prefs() {
    const p = read(K_PREFS, {});
    return Object.assign({}, DEFAULT_PREFS, p, { settings: Object.assign({}, DEFAULT_PREFS.settings, p.settings || {}) });
  }
  const savePrefs = (p) => write(K_PREFS, p);
  const history = () => read(K_HIST, []);

  function entryKey(spec) { return spec.dayKey + '#' + spec.variant + '#' + spec.scene; }

  /** Guarda (o actualiza) la creación en el historial. */
  function remember(spec, thumb) {
    const list = history();
    const key = entryKey(spec);
    const existing = list.find((e) => e.key === key);
    const item = Object.assign(existing || { key, rating: 0, created: Date.now() }, {
      dayKey: spec.dayKey, variant: spec.variant, scene: spec.scene, title: spec.title,
      tone: spec.tone, palette: spec.palette, thumb: thumb || (existing && existing.thumb) || null,
    });
    const next = [item].concat(list.filter((e) => e.key !== key)).slice(0, MAX_HISTORY);
    if (!write(K_HIST, next)) write(K_HIST, next.slice(0, 12).map((e) => Object.assign({}, e, { thumb: null })));
    return item;
  }

  /** Valorar 1–5: ajusta el sesgo de la escena → el Director "aprende" gustos. */
  function rate(spec, stars) {
    const list = history();
    const key = entryKey(spec);
    const item = list.find((e) => e.key === key);
    const prev = item ? item.rating : 0;
    if (item) { item.rating = stars; write(K_HIST, list); }
    const p = prefs();
    const delta = (stars - 3) * 0.18 - (prev ? (prev - 3) * 0.18 : 0);
    p.sceneBias[spec.scene] = clamp((p.sceneBias[spec.scene] || 0) + delta, -1, 1);
    if (!prev) p.ratings += 1;
    savePrefs(p);
    return p.sceneBias[spec.scene];
  }

  function ratingOf(spec) { const e = history().find((x) => x.key === entryKey(spec)); return e ? e.rating : 0; }
  function clear() { write(K_HIST, []); const p = prefs(); p.sceneBias = {}; p.ratings = 0; savePrefs(p); }

  A.Store = { prefs, savePrefs, history, remember, rate, ratingOf, clear };
})(window.AURA);
