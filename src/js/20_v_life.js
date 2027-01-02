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
    const shop = store.count('shopping', (s) => !s.bought) + (globalThis.__shared?.list('shopping') || []).filter((s) => !s.bought).length;
    const h = healthToday().filter((x) => !x.done).length;
    const proj = store.count('projects', (p) => p.status !== 'hecho');
    const goals = store.all('goals', (g) => Number(g.year) === new Date().getFullYear());
    const gAvg = goals.length ? Math.round(sum(goals, (g) => m_views_personal.goalProgress(g)) / goals.length) : 0;
    const media = store.count('media', (m) => m.status === 'encurso');
    const soon = store.count('pantry', (p) => p.expiry && diffDays(today(), p.expiry) <= 3 && diffDays(today(), p.expiry) >= 0);
    const cards = [
      ['estudio', 'Estudio', studyLine()],
      ['hogar', 'Hogar', choresToday ? `${plural(choresToday, 'tarea toca', 'tareas tocan')} hoy` : 'Tareas que vuelven solas'],
      ['cocina', 'La nevera', shop ? `${plural(shop, 'cosa', 'cosas')} en la lista${soon ? ` · ${soon} caduca pronto` : ''}` : 'Menú semanal y lista'],
      ['gastos', 'Dinero', globalThis.__eris.fuel()],
      ['salud', 'Salud', h ? `${plural(h, 'recordatorio', 'recordatorios')} hoy` : 'Medicación, citas, hábitos'],
      ['ejercicio', 'Ejercicio', globalThis.__exLine ? globalThis.__exLine() : 'Tu cielo de estrellas'],
      ['proyectos', 'Proyectos', proj ? plural(proj, 'proyecto activo', 'proyectos activos') : 'Iniciativas largas'],
      ['ocio', 'Ocio', media ? `${media} en curso` : 'Series, pelis, animes, libros, juegos y planes'],
      ['gente', 'Mi gente', 'Cumpleaños y ganas de estar'],
      ['donde', '¿Dónde puse…?', globalThis.__find.line()],
      ['objetivos', 'Objetivos del año', goals.length ? `${gAvg}% de media` : 'Metas con avance simple'],
    ];
    const tools = [['bandeja', 'Bandeja', inboxTasks().length], ['cuaderno', 'Cuaderno', 0], ['crono', 'Cronómetro', 0], ['archivo', 'Archivo', 0]];
    const { name, plain } = m_names, garden = globalThis.__garden(), greek = globalThis.__greek(), art = garden ? m_garden.art : m_griega.art;
    const info = Object.fromEntries(cards.map(([id, , s]) => [id, [name(id), plain(id) ? `${plain(id)} · ${s}` : s]]));
    info.compartido = [name('compartido'), plain('compartido') ? 'Compartido · Con quién y qué' : 'Con quién y qué se comparte'];
    const GROUPS = [['Día a día', ['hogar', 'cocina', 'gastos', 'salud', 'donde']], ['Construir', ['estudio', 'proyectos', 'objetivos']], ['Para mí', ['gente', 'ocio']]];
    const pend = [h && plural(h, 'recordatorio de salud', 'recordatorios de salud'), shop && `${plural(shop, 'cosa', 'cosas')} en la compra`, choresToday && plural(choresToday, 'tarea de casa', 'tareas de casa')].filter(Boolean);
    const calm = garden ? 'Todo tranquilo en tu jardín.' : greek ? 'Calma en el Olimpo.' : 'Nada urgente en tus módulos.';
    // En el Jardín cada módulo es un sobre de semillas y en la Griega, una metopa del templo; en las otras temáticas, una fila
    const row = (id) => garden || greek
      ? `<a class="packet m-${id}" href="#/${id}"><span class="pk-art">${art(id)}</span><strong>${info[id][0]}</strong><small>${info[id][1]}</small></a>`
      : `<a class="space-row m-${id}" href="#/${id}"><span class="sr-ico">${globalThis.__space() ? globalThis.__badge(id) : id === 'compartido' ? svg('send') : icon(id)}</span><span class="sr-main"><strong>${info[id][0]}</strong><small>${info[id][1]}</small></span><span class="sr-go">${svg('right')}</span></a>`;
    const box = garden || greek ? 'packets' : 'space-list';
    const groups = GROUPS.map(([g, ids]) => [g, ids.filter((id) => globalThis.__modOn(id))]).filter(([, ids]) => ids.length);
    const qt = tools.filter(([id]) => globalThis.__modOn(id));
    return `
      <header class="page-head"><div><p class="eyebrow">${garden ? 'Tu rincón' : greek ? 'Tu monte' : globalThis.__space() ? 'Tu nave' : 'Tu espacio'}</p><h1>${icon('inicio')} ${name('inicio')}</h1>
        <p class="space-sum">${pend.length ? `Hoy: ${pend.join(' · ')}.` : calm}</p></div></header>
      ${globalThis.__find.btn()}
      ${qt.length ? `<div class="tool-row quick">${qt.map(([id, t, n]) => `<a class="tool" href="#/${id === 'cuaderno' ? 'bandeja/cuaderno' : id}">${garden || greek ? art(id) : globalThis.__space() ? globalThis.__badge(id) : icon(id)}<span>${name(id) || t}</span>${plain(id) ? `<small>${plain(id)}</small>` : ''}${n ? `<b class="tool-n">${n}</b>` : ''}</a>`).join('')}</div>` : ''}
      ${groups.map(([g, ids]) => `<section class="space-group"><h3 class="section-title">${g}</h3><div class="${box}">${ids.map(row).join('')}</div></section>`).join('')}
      <section class="space-group"><h3 class="section-title">Con otras personas</h3><div class="${box}">${row('compartido')}</div></section>
      ${globalThis.__find.offer()}
      ${!groups.length ? '<p class="muted">Aún no tienes módulos activos. Puedes activarlos en Personalización.</p>' : ''}
    `;
  },
};
return { default: __default };
})();

