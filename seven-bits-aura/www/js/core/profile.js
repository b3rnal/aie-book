/* AURA · Perfil: el formulario "Arma tu AURA".
 * Define quién usa la app, su personalidad, estilos, intereses y ritmo.
 * Se guarda SOLO en el dispositivo y se puede ajustar en cualquier momento.
 * La edad restringe tonos y contenido (protección de menores). */
(function (A) {
  'use strict';
  const { clamp } = A.util;
  const KEY = 'aura.profile.v1';

  const PERSONAS = {
    explorador: { name: 'Explorador', hint: 'curioso, inquieto', v: { energy: 0.6, play: 0.5, formal: 0.3, calm: 0.3, edge: 0.4 }, tone: 'fun', scenes: { flow: 0.35, glass: 0.2 } },
    sonador:    { name: 'Soñador',    hint: 'poético, contemplativo', v: { energy: 0.25, play: 0.4, formal: 0.2, calm: 0.85, edge: 0.2 }, tone: 'calm', scenes: { aurora: 0.45, glass: 0.2 } },
    analitico:  { name: 'Analítico',  hint: 'datos y precisión', v: { energy: 0.4, play: 0.2, formal: 0.8, calm: 0.5, edge: 0.3 }, tone: 'serious', scenes: { neural: 0.45, glyphs: 0.3 } },
    festivo:    { name: 'Festivo',    hint: 'color, gente, energía', v: { energy: 0.85, play: 0.9, formal: 0.2, calm: 0.2, edge: 0.3 }, tone: 'fun', scenes: { typo: 0.45, flow: 0.2 } },
    sereno:     { name: 'Sereno',     hint: 'calma y orden', v: { energy: 0.2, play: 0.3, formal: 0.5, calm: 0.95, edge: 0.1 }, tone: 'calm', scenes: { aurora: 0.3, flow: 0.25 } },
    rebelde:    { name: 'Rebelde',    hint: 'contraste, lo inesperado', v: { energy: 0.75, play: 0.5, formal: 0.2, calm: 0.2, edge: 0.9 }, tone: 'raw', scenes: { glyphs: 0.4, neural: 0.2 } },
  };

  const INTERESTS = {
    ciencia: ['Ciencia', { aurora: 0.2, neural: 0.15 }], tecnologia: ['Tecnología', { neural: 0.3, glyphs: 0.2 }],
    naturaleza: ['Naturaleza', { flow: 0.25, glass: 0.15 }], arte: ['Arte y diseño', { typo: 0.3 }],
    musica: ['Música', { flow: 0.2, typo: 0.1 }], cine: ['Cine y series', { glyphs: 0.1, typo: 0.1 }],
    deporte: ['Deporte', { flow: 0.2 }], gastronomia: ['Gastronomía', {}], bienestar: ['Bienestar', { aurora: 0.2 }],
    negocios: ['Negocios', { neural: 0.2 }], viajes: ['Viajes y culturas', { glass: 0.15 }],
  };

  const AGES = { menor: 'Menor de 13', teen: 'De 13 a 17', adulto: '18 o más' };
  const ALLOWED_TONES = { menor: ['kids'], teen: ['kids', 'fun', 'calm', 'serious'], adulto: ['kids', 'fun', 'calm', 'serious', 'raw'] };

  const DEFAULT = {
    complete: false, edad: 'adulto', persona: 'sonador', estilos: [], intereses: [],
    ritmo: 0.5, texto: 'equilibrado', noticias: 'todas',
    calendario: ['nacional', 'internacional', 'astronomia'], updated: 0,
  };

  /** Preguntas del formulario (la UI se genera desde aquí: añadir una pregunta = una línea). */
  function questions() {
    return [
      { id: 'edad', type: 'single', label: '¿Quién usará AURA?', note: 'Ajusta tonos y contenido. Los menores solo ven el tono Infantil.', options: Object.entries(AGES) },
      { id: 'persona', type: 'single', label: '¿Con cuál te identificas hoy?', options: Object.entries(PERSONAS).map(([k, p]) => [k, `${p.name} · ${p.hint}`]) },
      { id: 'estilos', type: 'multi', max: 4, label: 'Estilos, épocas y culturas que te inspiran', note: 'Elige hasta 4. AURA los combina con tu clima y tu día.',
        options: A.Styles.LENSES.map((l) => [l.id, `${l.name} · ${l.era}`]) },
      { id: 'intereses', type: 'multi', max: 5, label: 'Temas que te interesan', options: Object.entries(INTERESTS).map(([k, v]) => [k, v[0]]) },
      { id: 'ritmo', type: 'range', label: 'Ritmo visual', ends: ['Calma', 'Intenso'] },
      { id: 'texto', type: 'single', label: '¿Cuánto texto quieres?', options: [['minimo', 'Solo arte'], ['equilibrado', 'Equilibrado'], ['revista', 'Modo revista']] },
      { id: 'noticias', type: 'single', label: 'Noticias', options: [['todas', 'Sí, todas'], ['positivas', 'Solo buenas noticias'], ['no', 'Sin noticias']] },
      { id: 'calendario', type: 'multi', label: 'Fechas que quieres tener presentes', options: [['nacional', 'Fiestas de mi país'], ['internacional', 'Días internacionales'], ['astronomia', 'Cielo: lunas y solsticios'], ['tradicion', 'Festividades religiosas y tradicionales']] },
    ];
  }

  function get() {
    try { return Object.assign({}, DEFAULT, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return Object.assign({}, DEFAULT); }
  }
  function save(p) {
    p.updated = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* sin almacenamiento */ }
    return p;
  }

  /** Vector de personalidad ajustado por el ritmo elegido. */
  function vector(p) {
    const base = (PERSONAS[p.persona] || PERSONAS.sonador).v;
    const r = clamp(p.ritmo);
    return Object.assign({}, base, { energy: clamp(base.energy * 0.6 + r * 0.4), calm: clamp(base.calm * 0.6 + (1 - r) * 0.4) });
  }

  function sceneAffinity(p) {
    const out = Object.assign({}, (PERSONAS[p.persona] || {}).scenes);
    for (const i of p.intereses || []) for (const [s, w] of Object.entries((INTERESTS[i] || [0, {}])[1])) out[s] = (out[s] || 0) + w;
    return out;
  }

  const allowedTones = (p) => ALLOWED_TONES[p.edad] || ALLOWED_TONES.adulto;
  /** Tono efectivo: respeta la elección del usuario solo si su edad lo permite. */
  function resolveTone(requested, p) {
    const ok = allowedTones(p);
    if (ok.includes(requested)) return requested;
    const pref = (PERSONAS[p.persona] || {}).tone;
    return ok.includes(pref) ? pref : (ok.includes('calm') ? 'calm' : ok[0]);
  }

  /** Resumen sin datos personales: lo único que viaja al Director remoto, si está activo. */
  function summary(p) {
    return { edad: p.edad, persona: p.persona, estilos: p.estilos, intereses: p.intereses, ritmo: p.ritmo, noticias: p.noticias };
  }

  A.Profile = { PERSONAS, INTERESTS, AGES, questions, get, save, vector, sceneAffinity, allowedTones, resolveTone, summary };
})(window.AURA);
