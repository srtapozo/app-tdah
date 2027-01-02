// ===== js/sample.js =====
const m_sample = (() => {
const { store } = m_store;
const { today, addDays, weekStart, monthKey, uid } = m_utils;
const { ensureGenerated, createReviews } = m_core;
// Datos de ejemplo para probar la app rápidamente.




function loadSample() {
  const t = today();
  const T = (title, extra = {}) => store.put('tasks', { title, notes: '', date: t, time: null, duration: null, important: false, basic: false, status: 'todo', steps: [], reminders: [], spent: 0, area: 'general', ...extra });
  const steps = (...xs) => xs.map((text) => ({ id: uid(), text, done: false }));

  T('Responder el correo de la gestoría', { important: true, duration: 15, steps: steps('Abrir el correo', 'Leerlo entero', 'Escribir 3 frases', 'Enviar') });
  T('Pedir cita para el dentista', { basic: true, duration: 5, time: '10:30', reminders: [10] });
  T('Preparar la mochila del gimnasio', { duration: 10 });
  T('Leer 10 páginas', { duration: 20 });
  T('Revisar facturas del mes', { duration: 30, steps: steps('Reunir los papeles', 'Ordenarlos por fecha', 'Apuntar importes') });
  T('Devolver el paquete', { date: addDays(t, -2), duration: 15 });
  T('Escribir a Laura', { date: addDays(t, -1), duration: 5 });
  T('Idea: regalo de cumpleaños para mamá', { date: null });
  T('Mirar el seguro del coche', { date: null });
  T('Comprar pilas', { date: null });

  store.put('events', { title: 'Dentista', date: addDays(t, 1), time: '17:00', duration: 45, important: true, reminders: [1440, 120, 30], location: 'Clínica' });
  store.put('events', { title: 'Cena con amigos', date: addDays(t, 3), time: '21:00', duration: 120, important: false, reminders: [180] });

  [['🍽️', 'Fregar / poner el lavavajillas', 1, 15, 0], ['🗑️', 'Sacar la basura', 2, 5, 1], ['👕', 'Poner una lavadora', 3, 10, 0], ['🧹', 'Barrer / aspirar', 7, 25, 2], ['🚿', 'Limpiar el baño', 7, 30, 4], ['🪴', 'Regar las plantas', 4, 5, 1]]
    .forEach(([emoji, title, every, duration, off]) => store.put('chores', { title, emoji, mode: 'every', every, days: [], nextDue: addDays(t, off), duration, archived: false }));
  store.put('chores', { title: 'Limpiar los cristales', emoji: '🪟', mode: 'every', every: 30, days: [], nextDue: t, duration: 30, archived: true });

  const subj = store.put('subjects', { name: 'Oposiciones · Bloque I', color: '#7aa6f0', examDate: addDays(t, 60), examTime: '09:00', reminders: [30, 5], slots: [{ wd: 1, start: '18:00', end: '19:30' }, { wd: 3, start: '18:00', end: '19:30' }, { wd: 6, start: '10:00', end: '12:00' }] });
  ['La Constitución española', 'Derechos fundamentales', 'La Corona', 'Las Cortes Generales', 'El Gobierno', 'El Poder Judicial', 'Organización territorial', 'La Unión Europea', 'Procedimiento administrativo', 'Contratos del sector público', 'Empleo público', 'Igualdad y violencia de género']
    .forEach((name, i) => {
      const tp = store.put('topics', { subjectId: subj.id, name: `Tema ${i + 1}. ${name}`, order: i, studied: i < 3, studiedAt: i < 3 ? t : null });
      if (i < 3) createReviews(tp);
    });
  store.put('mocks', { subjectId: subj.id, date: addDays(t, -7), score: '6.5', notes: 'Fallé en plazos' });

  store.put('pantry', { name: 'Leche', qty: '2 bricks', expiry: addDays(t, 2), section: 'lacteos' });
  store.put('pantry', { name: 'Huevos', qty: '6', expiry: addDays(t, 9), section: 'lacteos' });
  store.put('pantry', { name: 'Arroz', qty: '1 kg', expiry: null, section: 'despensa' });
  store.put('pantry', { name: 'Cebolla', qty: '3', expiry: null, section: 'fruta' });
  store.put('shopping', { name: 'Pan', section: 'pan', price: '1.2', bought: false });
  store.put('shopping', { name: 'Tomates', section: 'fruta', price: '2.5', bought: false });
  store.put('shopping', { name: 'Detergente', section: 'limpieza', price: '6', bought: false });

  store.put('menus', {
    id: weekStart(t),
    days: {
      0: { comida: { name: 'Lentejas', ing: ['lentejas', 'zanahoria', 'cebolla', 'chorizo'] }, cena: { name: 'Tortilla de patatas', ing: ['huevos', 'patatas', 'cebolla'] } },
      1: { comida: { name: 'Pasta boloñesa', ing: ['pasta', 'carne picada', 'tomate frito'] }, cena: { name: 'Ensalada y yogur', ing: ['lechuga', 'tomates', 'yogur'] } },
      2: { comida: { name: 'Arroz con pollo', ing: ['arroz', 'pollo', 'pimiento'] } },
      3: { cena: { name: 'Crema de calabacín', ing: ['calabacín', 'patatas', 'queso'] } },
    },
  });

  const mk = monthKey(t);
  store.put('months', {
    id: mk,
    income: [{ id: uid(), name: 'Nómina', amount: 1650 }],
    fixed: [{ id: uid(), name: 'Alquiler', amount: 650, day: 1, paid: true, reminders: [4320, 1440, 0] }, { id: uid(), name: 'Luz', amount: 60, day: 15, paid: false, reminders: [1440, 0] }, { id: uid(), name: 'Internet y móvil', amount: 45, day: Math.min(28, Number(t.slice(8, 10)) + 2), paid: false, reminders: [4320, 1440, 0] }, { id: uid(), name: 'Gimnasio', amount: 30, day: 5, paid: true, reminders: [1440] }],
    variable: [{ id: uid(), name: 'Supermercado', budget: 300, entries: [{ id: uid(), amount: 64.3, note: 'Compra grande', date: t }, { id: uid(), amount: 22.1, note: '', date: t }] }, { id: uid(), name: 'Ocio', budget: 100, entries: [{ id: uid(), amount: 18, note: 'Cine', date: t }] }, { id: uid(), name: 'Transporte', budget: 50, entries: [] }],
    savings: [{ id: uid(), name: 'Colchón de emergencia', amount: 200 }],
  });

  store.put('health', { title: 'Medicación de la mañana', kind: 'medicacion', sched: 'daily', times: ['08:00'], days: [], n: 1, start: t, reminders: [0, 30], active: true });
  store.put('health', { title: 'Beber agua', kind: 'hidratacion', sched: 'daily', times: ['11:00', '13:00', '17:00', '19:00'], days: [], n: 1, start: t, reminders: [0], active: true });
  store.put('health', { title: 'Moverme 20 minutos', kind: 'ejercicio', sched: 'weekdays', times: ['19:00'], days: [1, 3, 5], n: 1, start: t, reminders: [15], active: true });
  store.put('health', { title: 'Revisión médica', kind: 'cita', sched: 'once', date: addDays(t, 5), times: ['11:15'], days: [], n: 1, start: null, reminders: [2880, 1440, 120, 30], active: true });

  const p1 = store.put('projects', { name: 'Viaje de verano', emoji: '🏖️', description: 'Elegir sitio, fechas y presupuesto', status: 'activo' });
  T('Preguntar a todos qué fechas pueden', { date: null, projectId: p1.id, area: 'proyecto' });
  T('Comparar precios de alojamiento', { date: null, projectId: p1.id, area: 'proyecto' });
  store.put('projects', { name: 'Aprender a tocar el ukelele', emoji: '🎸', description: '10 minutos cuando apetezca', status: 'pausa' });

  store.put('media', { type: 'serie', title: 'Una serie pendiente', status: 'encurso', rating: 0, notes: 'Temporada 2' });
  store.put('media', { type: 'libro', title: 'Un libro que me recomendaron', status: 'pendiente', rating: 0 });
  store.put('media', { type: 'peli', title: 'Una película que me encantó', status: 'visto', rating: 5 });
  store.put('plans', { title: 'Ruta por la sierra', date: null, notes: 'Primavera' });
  store.put('plans', { title: 'Cine con Sara', date: addDays(t, 6), time: '19:30', notes: '' });

  store.put('goals', { title: 'Leer 12 libros', year: new Date().getFullYear(), progress: 25, milestones: [], why: 'Desconectar de pantallas' });
  store.put('goals', { title: 'Aprobar la oposición', year: new Date().getFullYear(), progress: 0, why: 'Estabilidad', milestones: [{ id: uid(), text: 'Tener todo el temario visto', done: false }, { id: uid(), text: 'Hacer 5 simulacros', done: false }, { id: uid(), text: 'Presentarme al examen', done: false }] });

  store.put('blocks', { name: 'Trabajo', kind: 'hide', start: '09:30', end: '15:00', days: [1, 2, 3, 4, 5], suggestion: '', color: '#cbd5e1' });
  store.put('blocks', { name: 'Trayecto en bus', kind: 'block', start: '08:35', end: '09:20', days: [1, 2, 3, 4, 5], suggestion: 'Lectura o repasar tarjetas', color: '#8ecae6' });

  const hueco = (n) => ({ id: uid(), n }), c1 = hueco('Papeles'), c2 = hueco('Pilas y cables');
  const m1 = store.put('muebles', { kind: 'comoda', room: 'Dormitorio', name: '', label: '', createdAt: Date.now(), rows: [{ t: 'cajon', cells: [c1, c2] }, { t: 'cajon', cells: [hueco('Camisetas')] }, { t: 'cajon', cells: [hueco('Ropa de cama')] }] });
  store.put('muebles', { kind: 'estanteria', room: 'Salón', name: '', label: '', createdAt: Date.now() + 1, rows: ['Libros', 'Juegos de mesa', 'Fotos'].map((n) => ({ t: 'balda', cells: [hueco(n)] })) });
  const guardar = (title, c, extra = {}) => store.put('cosas', { title, mId: c ? m1.id : '', hId: c?.id || '', place: c ? `Dormitorio › Cómoda › ${c.n}` : '', aka: [], createdAt: Date.now(), ...extra });
  guardar('Pasaporte', c1, { aka: ['documentación'] }); guardar('Garantía de la lavadora', c1); guardar('Cargador de la cámara', c2); guardar('Adornos de Navidad', null, { place: 'Trastero, balda de arriba' });
  const mods = store.settings.mods || {}; if (!('donde' in mods)) store.setSettings({ mods: { ...mods, donde: true } });

  ensureGenerated();
  store.setLocal('welcomed', true);
}
return { loadSample };
})();

