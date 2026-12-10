/* AURA · Recordatorios del usuario, dentro del sistema y en el dispositivo.
 * Repetición: ninguna, diaria, semanal o anual. Avisan con un toast y, si hay permiso,
 * con una notificación del sistema. (En app nativa: plugin Local Notifications de Capacitor.) */
(function (A) {
  'use strict';
  const KEY = 'aura.reminders.v1';
  const REPEAT = { none: 'Una vez', daily: 'Cada día', weekly: 'Cada semana', yearly: 'Cada año' };

  const list = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } };
  const write = (l) => { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) { /* sin almacenamiento */ } };

  function add(text, at, repeat = 'none') {
    const l = list();
    const r = { id: A.util.uid(), text: String(text).slice(0, 140), at, repeat, lastFired: 0 };
    l.push(r); write(l); return r;
  }
  function remove(id) { write(list().filter((r) => r.id !== id)); }

  /** Próxima ocurrencia (Date) a partir de `now`, o null si ya pasó y no se repite. */
  function next(r, now = new Date()) {
    let d = new Date(r.at);
    if (isNaN(d)) return null;
    if (r.repeat === 'none') return d;
    const step = { daily: (x) => x.setDate(x.getDate() + 1), weekly: (x) => x.setDate(x.getDate() + 7), yearly: (x) => x.setFullYear(x.getFullYear() + 1) }[r.repeat];
    while (d < now && step) { step(d); }
    return d;
  }

  function upcoming(now = new Date(), days = 30) {
    const limit = new Date(now.getTime() + days * 864e5);
    return list().map((r) => ({ r, when: next(r, now) }))
      .filter((x) => x.when && x.when <= limit && (x.r.repeat !== 'none' || x.when >= new Date(now.getTime() - 3600e3)))
      .sort((a, b) => a.when - b.when);
  }

  /** Revisa vencimientos. Devuelve los que hay que avisar ahora (y los marca). */
  function due(now = new Date()) {
    const l = list(), fired = [];
    for (const r of l) {
      let occ = new Date(r.at);
      if (r.repeat !== 'none') { occ = next(r, new Date(now.getTime() - 60e3)); }
      if (occ && occ <= now && now - occ < 15 * 60e3 && r.lastFired < occ.getTime()) { r.lastFired = occ.getTime(); fired.push(r); }
    }
    if (fired.length) write(l);
    return fired;
  }

  async function notify(r) {
    try {
      if ('Notification' in window && Notification.permission === 'granted') new Notification('AURA · Recordatorio', { body: r.text, icon: 'icons/icon.svg' });
    } catch (e) { /* algunos WebViews no soportan Notification */ }
  }
  async function askPermission() {
    try { if ('Notification' in window && Notification.permission === 'default') return await Notification.requestPermission(); } catch (e) { /* ignorar */ }
    return 'Notification' in window ? Notification.permission : 'unsupported';
  }

  A.Reminders = { REPEAT, list, add, remove, next, upcoming, due, notify, askPermission };
})(window.AURA);
