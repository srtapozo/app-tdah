// ===== js/views/life.js =====
const m_views_life = (() => {
const { store } = m_store;
const { today, sum, plural, diffDays } = m_utils;
const { studyStats, inboxTasks, healthToday } = m_core;
const { icon, svg } = m_icons;
// Centro «Inicio»: acceso a los módulos de vida cotidiana con un resumen de una línea.





function studyLine() {
  const subs = store.all('subjects').filter((s) => s.examDate && s.examDate >= today()).sort((a, b) => a.examDate.localeCompare(b.examDate));
  if (subs[0]) { const st = studyStats(subs[0]); return `${subs[0].name}: examen en ${plural(st.daysLeft, 'día', 'días')}`; }
  const n = store.count('subjects');
  return n ? plural(n, 'asignatura', 'asignaturas') : 'Asignaturas y temas';
}

const __default = {
  title: 'Inicio',
  render() {
    const choresToday = store.count('tasks', (t) => t.choreId && t.status === 'todo' && t.date <= today());
    const shop = store.count('shopping', (s) => !s.bought);
    const h = healthToday().filter((x) => !x.done).length;
    const proj = store.count('projects', (p) => p.status !== 'hecho');
    const goals = store.all('goals', (g) => Number(g.year) === new Date().getFullYear());
    const gAvg = goals.length ? Math.round(sum(goals, (g) => m_views_personal.goalProgress(g)) / goals.length) : 0;
    const media = store.count('media', (m) => m.status === 'encurso');
    const soon = store.count('pantry', (p) => p.expiry && diffDays(today(), p.expiry) <= 3 && diffDays(today(), p.expiry) >= 0);
    const cards = [
      ['estudio', 'Estudio', studyLine()],
      ['hogar', globalThis.__space() ? 'Hábitat' : 'Hogar', choresToday ? `${plural(choresToday, 'tarea toca', 'tareas tocan')} hoy` : 'Tareas que vuelven solas'],
      ['cocina', 'La nevera', shop ? `${plural(shop, 'cosa', 'cosas')} en la lista${soon ? ` · ${soon} caduca pronto` : ''}` : 'Menú semanal y lista'],
      ['gastos', globalThis.__eris.name(), globalThis.__eris.fuel()],
      ['salud', globalThis.__space() ? 'Enfermería' : 'Salud', h ? `${plural(h, 'recordatorio', 'recordatorios')} hoy` : 'Medicación, citas, hábitos'],
      ['ejercicio', 'Ejercicio', globalThis.__exLine ? globalThis.__exLine() : 'Tu cielo de estrellas'],
      ['proyectos', 'Proyectos', proj ? plural(proj, 'proyecto activo', 'proyectos activos') : 'Iniciativas largas'],
      ['ocio', 'Ocio', media ? `${media} en curso` : 'Series, libros, pelis y planes'],
      ['gente', 'Mi gente', 'Cumpleaños y ganas de estar'],
      ['objetivos', 'Objetivos del año', goals.length ? `${gAvg}% de media` : 'Metas con avance simple'],
    ];
    const tools = [['bandeja', 'Bandeja', inboxTasks().length], ['cuaderno', 'Cuaderno', 0], ['crono', 'Cronómetro', 0], ['archivo', 'Archivo', 0]];
    const space = globalThis.__space();
    const SPACE = { hogar: 'La Estación', cocina: 'Bodega de víveres', estudio: 'Academia espacial', proyectos: 'Misiones y expediciones', objetivos: 'Destinos', ocio: 'Cubierta de recreo', gente: 'Tripulación' };
    const PLAIN = { salud: 'Salud', gastos: 'Mi dinero' };
    const info = Object.fromEntries(cards.map(([id, t, s]) => [id, space && SPACE[id] ? [SPACE[id], `${t} · ${s}`] : space && PLAIN[id] ? [t, `${PLAIN[id]} · ${s}`] : [t, s]]));
    const GROUPS = [['Día a día', ['hogar', 'cocina', 'gastos', 'salud']], ['Construir', ['estudio', 'proyectos', 'objetivos']], ['Para mí', ['gente', 'ocio']]];
    const pend = [h && plural(h, 'recordatorio de salud', 'recordatorios de salud'), shop && `${plural(shop, 'cosa', 'cosas')} en la compra`, choresToday && plural(choresToday, `tarea de ${(globalThis.__space?.() ? 'Hábitat' : 'Hogar')}`, `tareas de ${(globalThis.__space?.() ? 'Hábitat' : 'Hogar')}`)].filter(Boolean);
    const row = (id) => `<a class="space-row m-${id}" href="#/${id}"><span class="sr-ico">${icon(id)}</span><span class="sr-main"><strong>${info[id][0]}</strong><small>${info[id][1]}</small></span><span class="sr-go">${svg('right')}</span></a>`;
    const groups = GROUPS.map(([g, ids]) => [g, ids.filter((id) => globalThis.__modOn(id))]).filter(([, ids]) => ids.length);
    const qt = tools.filter(([id]) => globalThis.__modOn(id));
    return `
      <header class="page-head"><div><p class="eyebrow">${space ? 'Tu nave' : 'Tu espacio'}</p><h1>${icon('inicio')} ${space ? 'Mi Nave' : 'Mi espacio'}</h1>
        <p class="space-sum">${pend.length ? `Hoy: ${pend.join(' · ')}.` : 'Nada urgente en tus módulos.'}</p></div></header>
      ${qt.length ? `<div class="tool-row quick">${qt.map(([id, t, n]) => `<a class="tool" href="#/${id === 'cuaderno' ? 'bandeja/cuaderno' : id}">${icon(id)}<span>${space && id === 'cuaderno' ? 'Bitácora de a bordo' : t}</span>${n ? `<b class="tool-n">${n}</b>` : ''}</a>`).join('')}</div>` : ''}
      ${groups.map(([g, ids]) => `<section class="space-group"><h3 class="section-title">${g}</h3><div class="space-list">${ids.map(row).join('')}</div></section>`).join('')}
      <section class="space-group"><h3 class="section-title">Con otras personas</h3><div class="space-list"><a class="space-row" href="#/compartido"><span class="sr-ico">${svg('send')}</span><span class="sr-main"><strong>Compartido</strong><small>Notas, hogar, compra y despensa</small></span><span class="sr-go">${svg('right')}</span></a></div></section>
      ${!groups.length ? '<p class="muted">Aún no tienes módulos activos. Puedes activarlos en Configuración.</p>' : ''}
    `;
  },
};
return { default: __default };
})();

