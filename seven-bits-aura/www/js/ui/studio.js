/* AURA · UI del Estudio de curación: tú defines temas, la IA propone, tú validas. */
(function (A) {
  'use strict';
  A.UI = A.UI || {};
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const T = () => A.Themes;
  let editing = null;

  function form(t) {
    return `
      <div class="glass-inner st-form">
        <label class="fl">Título del tema<input class="field" name="title" maxlength="80" value="${esc(t.title)}" placeholder="Ej. Noches de posadas"></label>
        <label class="fl">Instrucción para la IA<textarea class="field" name="brief" rows="3" maxlength="600" placeholder="Qué debe transmitir, para quién, qué evitar…">${esc(t.brief)}</textarea></label>
        <div class="row2">
          <label class="fl">Público<select class="field" name="audience">${Object.entries(T().AUDIENCE).map(([k, v]) => `<option value="${k}" ${t.audience === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
          <label class="fl">Prioridad<input class="field" name="priority" type="number" min="1" max="9" value="${t.priority || 1}"></label>
        </div>
        <div class="row2">
          <label class="fl">Desde<input class="field" name="from" type="date" value="${esc(t.from)}"></label>
          <label class="fl">Hasta<input class="field" name="to" type="date" value="${esc(t.to)}"></label>
        </div>
        <label class="fl">Países (códigos ISO, vacío = todos)<input class="field" name="regions" value="${esc(t.regions)}" placeholder="MX, CO, ES"></label>
        <div class="row">
          <button class="btn small" data-act="save-draft">Guardar borrador</button>
          <button class="btn small" data-act="propose">✦ Pedir propuesta a la IA</button>
        </div>
      </div>`;
  }

  function proposalCard(t) {
    const p = t.proposal; if (!p) return '';
    const L = A.Styles.BY_ID[p.lens];
    return `
      <div class="proposal">
        <div class="news-head"><span class="pill">${p.provider === 'remote' ? 'Propuesta del modelo' : 'Propuesta local'}</span><span class="pill">${esc(L ? L.name : p.lens)}</span><span class="pill">${esc(A.Director.CATALOG[p.scene].name)}</span><span class="pill">${esc(A.Narrator.TONES[p.tone] ? A.Narrator.TONES[p.tone].name : p.tone)}</span></div>
        <h3 class="pr-head">${esc(p.headline)}</h3>
        <p>${esc(p.deck)}</p>
        <p class="mono small">Palabra: ${esc(p.moodWord)}</p>
        <pre class="log small">${(p.rationale || []).map(esc).join('\n')}</pre>
      </div>`;
  }

  function card(t) {
    const open = editing === t.id;
    return `
      <article class="theme st-${t.status}" data-id="${t.id}">
        <header data-act="toggle">
          <div><b>${esc(t.title || 'Sin título')}</b><small>${esc(T().AUDIENCE[t.audience])}${t.from ? ' · ' + t.from + (t.to ? ' → ' + t.to : '') : ''}${t.regions ? ' · ' + esc(t.regions) : ''}${t.source ? ' · servidor' : ''}</small></div>
          <span class="status">${T().STATUS[t.status]}</span>
        </header>
        ${open ? form(t) + proposalCard(t) + `
          <div class="row">
            ${t.proposal ? '<button class="btn small" data-act="preview">👁 Previsualizar en pantalla</button>' : ''}
            ${t.proposal && t.status !== 'aprobado' ? '<button class="btn small ok" data-act="approve">✓ Aprobar y publicar</button>' : ''}
            ${t.status !== 'rechazado' ? '<button class="btn small ghost" data-act="reject">✕ Rechazar</button>' : ''}
            <button class="btn small ghost" data-act="delete">Eliminar</button>
          </div>
          ${t.reviewNote ? `<p class="muted small">Nota del curador: ${esc(t.reviewNote)}</p>` : ''}` : ''}
      </article>`;
  }

  A.UI.renderStudio = function (root, app) {
    const prefs = app.state.prefs;
    const all = T().list();
    const count = (s) => all.filter((t) => t.status === s).length;
    root.innerHTML = `
      <p class="muted">Tú defines los temas y das la instrucción. La IA propone estilo, escena, tono y texto. <b>Nada se publica sin tu aprobación.</b></p>
      <div class="st-stats"><span>${count('aprobado')} aprobados</span><span>${count('propuesta')} por revisar</span><span>${count('borrador')} borradores</span></div>
      <button class="btn" data-act="new">+ Nuevo tema</button>
      <div class="themes">${all.map(card).join('') || '<p class="muted">Aún no hay temas. Crea el primero.</p>'}</div>
      <h3>Conexión con tu infraestructura</h3>
      <label class="fl">Endpoint de propuestas (LLM)<input class="field" id="st-endpoint" type="url" value="${esc(prefs.themesEndpoint || '')}" placeholder="https://api.tu-dominio.com/aura/themes/propose"></label>
      <label class="fl">URL de temas aprobados (sincronización)<input class="field" id="st-sync" type="url" value="${esc(prefs.themesSync || '')}" placeholder="https://api.tu-dominio.com/aura/themes"></label>
      <div class="row">
        <button class="btn small" data-act="sync">Sincronizar</button>
        <button class="btn small" data-act="export">Exportar JSON</button>
        <label class="btn small">Importar JSON<input type="file" accept="application/json" id="st-import" hidden></label>
      </div>`;

    const read = (art) => {
      const g = (n) => art.querySelector(`[name="${n}"]`).value.trim();
      return { title: g('title'), brief: g('brief'), audience: g('audience'), priority: +g('priority') || 1, from: g('from'), to: g('to'), regions: g('regions') };
    };
    const rerender = () => A.UI.renderStudio(root, app);

    root.onclick = async (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const art = b.closest('.theme'), id = art && art.dataset.id;
      const act = b.dataset.act;
      try {
        if (act === 'new') { editing = T().create({ title: '', brief: '' }).id; return rerender(); }
        if (act === 'toggle') { editing = editing === id ? null : id; return rerender(); }
        if (act === 'save-draft') { T().save(Object.assign(T().get(id), read(art), { status: 'borrador', proposal: null })); A.UI.toast('Borrador guardado'); return rerender(); }
        if (act === 'propose') {
          const f = read(art); if (!f.title || !f.brief) return A.UI.toast('Escribe título e instrucción');
          T().save(Object.assign(T().get(id), f));
          b.textContent = 'La IA está pensando…'; b.disabled = true;
          await T().propose(id, prefs.themesEndpoint);
          A.UI.toast('Propuesta lista: revísala y valida'); return rerender();
        }
        if (act === 'preview') { app.previewTheme(T().get(id)); A.UI.toast('Vista previa: solo tú la ves'); return; }
        if (act === 'approve') { T().setStatus(id, 'aprobado'); app.previewTheme(null); await app.regenerate({ remember: true }); A.UI.toast('Tema aprobado y publicado ✦'); return rerender(); }
        if (act === 'reject') { const note = prompt('Motivo del rechazo (opcional):') || ''; T().setStatus(id, 'rechazado', note); app.previewTheme(null); return rerender(); }
        if (act === 'delete') { if (confirm('¿Eliminar este tema?')) { T().remove(id); editing = null; app.previewTheme(null); } return rerender(); }
        if (act === 'sync') {
          prefs.themesSync = root.querySelector('#st-sync').value.trim(); app.savePrefs();
          if (!prefs.themesSync) return A.UI.toast('Indica la URL de tu servidor');
          const n = await T().syncRemote(prefs.themesSync); A.UI.toast(`${n} temas aprobados sincronizados`); await app.regenerate(); return rerender();
        }
        if (act === 'export') {
          const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([T().exportJSON()], { type: 'application/json' }));
          a.download = 'aura-temas.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
        }
      } catch (err) { A.UI.toast(err.message); rerender(); }
    };
    root.querySelector('#st-endpoint').onchange = (e) => { prefs.themesEndpoint = e.target.value.trim(); app.savePrefs(); };
    root.querySelector('#st-import').onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { A.UI.toast(`${T().importJSON(await f.text())} temas importados`); rerender(); } catch (err) { A.UI.toast('JSON inválido: ' + err.message); }
    };
  };
})(window.AURA);
