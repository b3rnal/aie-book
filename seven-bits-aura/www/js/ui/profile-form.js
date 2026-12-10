/* AURA · UI del formulario "Arma tu AURA". Se genera desde A.Profile.questions(). */
(function (A) {
  'use strict';
  A.UI = A.UI || {};
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /** Pinta el formulario en `root`. onSave(profile) se llama al guardar. */
  A.UI.renderProfileForm = function (root, onSave, opts = {}) {
    const p = A.Profile.get();
    const draft = JSON.parse(JSON.stringify(p));
    const qs = A.Profile.questions();
    root.innerHTML = `
      ${opts.intro ? `<div class="pf-intro"><h2>Arma tu AURA</h2><p class="muted">Seis respuestas y tu revista animada se ajusta a ti. Todo se guarda solo en este teléfono y puedes cambiarlo cuando quieras.</p></div>` : ''}
      ${qs.map((q) => `
        <fieldset class="pf-q" data-q="${q.id}">
          <legend>${esc(q.label)}</legend>
          ${q.note ? `<p class="muted small">${esc(q.note)}</p>` : ''}
          ${q.type === 'range'
            ? `<div class="pf-range"><span>${q.ends[0]}</span><input type="range" min="0" max="1" step="0.05" value="${draft[q.id]}"><span>${q.ends[1]}</span></div>`
            : `<div class="chips pf-chips">${q.options.map(([v, l]) => {
                const on = q.type === 'multi' ? (draft[q.id] || []).includes(v) : draft[q.id] === v;
                return `<button type="button" data-v="${v}" class="${on ? 'on' : ''}">${esc(l)}</button>`;
              }).join('')}</div>`}
        </fieldset>`).join('')}
      <button class="btn" data-act="save">${opts.intro ? 'Crear mi AURA ✦' : 'Guardar perfil'}</button>
      ${opts.intro ? '<button class="btn ghost" data-act="skip">Ahora no</button>' : ''}`;

    root.querySelectorAll('.pf-q').forEach((fs) => {
      const q = qs.find((x) => x.id === fs.dataset.q);
      if (q.type === 'range') { fs.querySelector('input').oninput = (e) => { draft[q.id] = +e.target.value; }; return; }
      fs.querySelector('.pf-chips').onclick = (e) => {
        const b = e.target.closest('button[data-v]'); if (!b) return;
        const v = b.dataset.v;
        if (q.type === 'single') { draft[q.id] = v; fs.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); return; }
        const set = new Set(draft[q.id] || []);
        if (set.has(v)) set.delete(v); else if (!q.max || set.size < q.max) set.add(v); else return A.UI.toast(`Máximo ${q.max}`);
        draft[q.id] = Array.from(set); b.classList.toggle('on', set.has(v));
      };
    });
    root.querySelector('[data-act="save"]').onclick = () => { draft.complete = true; onSave(A.Profile.save(draft)); };
    const skip = root.querySelector('[data-act="skip"]');
    if (skip) skip.onclick = () => { draft.complete = true; onSave(A.Profile.save(Object.assign(A.Profile.get(), { complete: true }))); };
  };
})(window.AURA);
