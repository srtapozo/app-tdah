// ===== js/messages.js =====
const m_messages = (() => {
const { pick } = m_utils;
// Mensajes amables, sin culpa. Se eligen al azar para que no suenen repetitivos.


const M = {
  skip: [
    'Cambiar de tarea también es avanzar. Vamos con otra.',
    'Esta no era la de ahora. No pasa nada.',
    'Tu cerebro sabe algo que la lista no sabe. Probemos otra.',
    'Saltar una tarea no es fallar: es elegir mejor el momento.',
    'Otra opción, sin drama. La anterior sigue ahí esperando.',
  ],
  postpone: [
    'Movida a otro día. Sin drama.',
    'Mañana también existe. Hecho.',
    'Pospuesta con cariño. Ya llegará su momento.',
    'Reorganizar es una forma de cuidarte.',
  ],
  drop: [
    'Soltar también es decidir. Queda en el Archivo por si acaso.',
    'Menos peso en la mochila. Puedes recuperarla cuando quieras.',
    'No todo tiene que hacerse. Bien elegido.',
  ],
  done: [
    '¡Hecho! Eso cuenta.',
    'Un paso menos. Bien.',
    'Lo empezaste y lo terminaste. Eso es mucho.',
    '¡Bien! Date un segundo para notarlo.',
    'Hecho es mejor que perfecto. Y está hecho.',
    'Otra cosa fuera de la cabeza. ¡Genial!',
  ],
  step: [
    'Paso hecho. Seguimos con calma.',
    '¡Uno menos! El siguiente es pequeño.',
    'Bien. Solo el siguiente paso, nada más.',
  ],
  overdue: [
    'Esto quedó de otros días. Tú decides qué hacer, sin prisa.',
    'Algunas cosas se movieron. Es normal: la vida pasa.',
    'Lo de otros días no es una deuda, es solo información.',
  ],
  empty: [
    'Nada pendiente para ahora. Puedes respirar.',
    'Día despejado. Si te apetece, mira la Bandeja; si no, descansa.',
    'Todo en calma por aquí.',
  ],
  battery: [
    'Hoy toca modo ahorro. Lo básico es suficiente.',
    'Descansar también es parte del plan.',
    'Con poca energía, hacer poco es hacer bien.',
  ],
  start: [
    'Solo empezar. No hace falta terminar.',
    'Cinco minutos y vemos. Sin compromiso.',
    'Lo difícil es arrancar, y ya lo estás haciendo.',
  ],
  timeUp: [
    'Tiempo cumplido. ¿Cómo vas?',
    '¡Ding! Has estado con ello. Eso ya vale.',
  ],
  stop: [
    'Paras aquí. Lo que hiciste cuenta.',
    'Guardado el tiempo. Puedes volver cuando quieras.',
  ],
  inbox: [
    'Apuntado. Ya no tienes que recordarlo.',
    'Fuera de la cabeza, dentro de la Bandeja.',
    'Guardado. Decide cuándo más tarde.',
  ],
  morning: [
    'Un día a la vez, una cosa a la vez.',
    'Hoy no tienes que hacerlo todo. Solo lo siguiente.',
    'Empieza por lo pequeño. Lo grande se ordena solo.',
    'Tu valor no depende de tu lista de tareas.',
  ],
  overload: [
    'Hay bastante para hoy. ¿Quieres pasar algo a otro día?',
  ],
};

const msg = (cat) => pick(M[cat] || M.morning);
return { msg };
})();

