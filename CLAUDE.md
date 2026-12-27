# App TDAH: notas para Claude

App web «segundo cerebro» para el día a día, sobre todo para personas con TDAH: clara, simple, siempre positiva, sin culpa. El repositorio es **público**: aquí no se escriben nombres, correos, códigos ni claves de nadie.

## Sincronizar con GitHub (norma pedida el 27-dic-2026)
- Repositorio `srtapozo/app-tdah`, rama `main`. Cuenta distinta de la de otros proyectos de este ordenador: la dirección remota lleva el usuario dentro y la autoría es solo de esta carpeta.
- **Al empezar**: `git pull --ff-only` y `node tools/publicar.mjs --estado`. Si falta algún ajuste, decirlo.
- **Al terminar cada petición que cambie algo**: subir la versión (`src/version.txt` y `CHANGELOG` en `29_v_board.js`), actualizar estas notas si hace falta y `node tools/publicar.mjs "Qué cambia" "<línea de coautoría>"`, sin pedir permiso cada vez. Construye, prueba, mira que no se cuele nada privado, sube con su etiqueta y espera a verlo en la web. Contar lo que diga que falta.
- En `main` solo va lo que funciona: cada subida sale en la web en uno o dos minutos.
- El inicio de sesión de GitHub lo hace la persona en su ventana, una vez por ordenador. Claude nunca escribe contraseñas ni claves.
- En otro ordenador: clonar con `https://srtapozo@github.com/srtapozo/app-tdah.git` y poner la autoría de la cuenta solo en esa carpeta (`git config user.name` y `user.email`, los de `git log`).
- Volver a una versión: `git revert`, o traer los archivos de su etiqueta (`git checkout v2.48.1.0 -- src`), y publicar como versión nueva. Nunca reescribir `main`.

## Cómo se trabaja
- Editar `src/` y construir con `node tools/construir.mjs`. Genera `index.html`, `web/` y `sw.js` (lo que se publica, por piezas) y `App-TDAH.html` (todo en un archivo, no se sube). Los generados no se editan.
- Los archivos de `src/css` y `src/js` se juntan por orden de nombre. `__VERSION__` y `__SERVER__` salen de `version.txt` y `servidor.txt`.
- Probar en el navegador integrado a 390 × 844 (móvil, lo principal) y a 1280 × 800. Datos de ejemplo: `m_sample.loadSample()`.
- Español, breve, en listas. Decir siempre que las pruebas no juzgan la sensación de uso.
- `.gitignore` es una lista de lo que **sí** se sube. Lo demás que haya en la carpeta (copias, capturas, datos exportados) se queda en el ordenador; `publicar.mjs` lo nombra. Un archivo nuevo de la app va dentro de `src/`, `tools/` o `web/`.
- `original/` y las copias del servidor antiguo (`servidor TDAH.txt`, `copia seguridad cloudflare OLD.txt`) son solo del ordenador: no tocar. En GitHub son la etiqueta `v2.45.0.0`.

## La web y el servidor
- **La web**: GitHub Pages desde `main` (raíz), `https://srtapozo.github.io/app-tdah/`. Solo sirve archivos: no guarda datos ni manda avisos.
- **El servidor**: Worker de Cloudflare `agenda-tdah`, `https://agenda-tdah.pozocomunicacion.workers.dev`, con una base de datos D1 (`DB`) y dos secretos (`SETUP_CODE`, `VAPID_JWK`). Sincroniza (`/api/sync`), comparte (`/api/share`) y avisa (`/api/push/*`).
- Desde GitHub, la app llama a ese servidor (`HOME` en `08_sync.js`). En cualquier otra dirección, al de la propia dirección.
- `servidor/worker.txt` (`cf-2.2`): además, la dirección de siempre enseña lo que haya en GitHub, para que los móviles que ya la usan no pierdan datos ni avisos (los datos del navegador van por dirección). Si GitHub no contesta, lo dice; no enseña una versión antigua. Puesto en Cloudflare el 27-dic-2026. Se pega a mano: si cambia, avisar.
- Los móviles guardan cada pieza con su huella (`?v=`). GitHub hace guardar todo 10 minutos: una versión nueva puede tardar eso en verse.
- Nunca probar contra el servidor real: solo leer (`/api/health`).
- GitHub admite archivos de hasta 100 MB y una web de hasta 1 GB. Lo que escribe cada persona no va ahí: va al servidor, con piezas de hasta 2 MB.

## Temáticas
- `settings.skin`: `clasica`, `espacial` o `jardin` (`m_theme`, `07_theme.js`). `__space()` y `__garden()` dicen cuál está activa. `settings.eris` se mantiene a la vez por compatibilidad.
- Paletas (solo clásica): Bosque, Lavanda y Noche; sin elegir, sigue el modo oscuro del dispositivo. Fondos: Liso, Hojas, Acuarela y Mi imagen.
- Nombres de cada módulo por temática: `m_names` (`07_theme.js`). Ilustraciones y escena del Jardín: `13b_jardin.js`; estilos: `04_jardin.css`. Lo común a las tres: `03_comun.css`.
- La cabecera (atrás circular y título) la unifica `unifyHead` en `41_app_arranque.js`. El icono grande del «+» sale de `third()` en `39_boton_mas.js`.

## Decisiones tomadas
- Hoy: botones de iniciar/terminar día, la hora, «Ahora toca» y debajo todo lo del día, sin ocultar nada; los carteles, al final.
- El desplegable de categoría de cada aviso se queda (si no, se olvida). Houston se queda en la clásica.
- La gamificación no se toca por ahora (tendrá otro nombre).
- Botón «+»: cuadrado redondeado en la espacial, redondo en las otras.
- En el Jardín nada se marchita: lo pendiente es un brote y lo hecho, una flor. El fondo tiene que hacer sentir la primavera al abrir. Corcho (Avisos) y libreta (Cuaderno y Compra), solo ahí.
- Espacial: «Mi espacio» es «Puente de mando» y «Hoy» es «Órbita».
- Avisos de una tarea: un solo interruptor (`task.avisos`) para la tarea y sus pasos; suena si tiene fecha y hora. Las tareas anteriores sin ese campo siguen como antes.
- Lo que no se comenta de una lista, se da por bueno.

## Sistema visual (V2.47, `05_sistema.css`)
- Letra: `--t1` a `--t5` (13, 14,5, 16, 19 y 26 px), nada por debajo de 12. Espacios `--e1` a `--e5`. Esquinas `--r-card` y `--r-item`.
- Botones: principal, suave (`soft`), texto (`ghost`) e icono; normal y `sm`. En las cabeceras, «+ Lo que sea» se convierte solo en un círculo «+» (`unifyHead`).
- Pestañas (`.seg`) para cambiar de vista; píldoras (`.chip-btn`, `.seg.small`) para filtrar.
- Zona táctil de 44 px, con `::before`/`::after` si el dibujo es menor. Pantallas vacías: `empty()`.

## Datos: que nadie pierda nada
- Al unir un código o traer una copia, `store.meet()` junta los dos sitios: en lo que existe en ambos (ajustes) manda el que tiene mucha más vida, y los espacios compartidos se suman. Sin eso, un móvil recién estrenado pisaba los ajustes del de siempre (hasta la V2.48.0).
- `load()` conserva lo que no conoce, para poder volver a una versión anterior. Con colecciones nuevas, la sincronización lo pide todo una vez (`cols`).
- Una colección nueva: añadirla a `COLLECTIONS` (`02_store.js`). El servidor admite cualquier nombre en minúsculas de hasta 20 letras.

## Cuadernos, Pareja y compartir (V2.48)
- Cuadernos (`33_cuaderno.js`, estilo Notejoy): cuaderno → apartados → notas, los tres con nombre. Colecciones `notebooks` y `sections`; cada nota lleva `nbId` y `secId`. Las notas de antes, sin `nbId`, salen en «Mis notas». Rutas `#/bandeja/cuaderno/<libro>/<nota>`.
- Se comparte el cuaderno, el apartado o la nota suelta (`shareId`, se hereda hacia dentro: `inScope`, `34_compartido.js`). Las notas del psicólogo (`psi`) no se comparten nunca, tampoco dentro de un cuaderno compartido.
- Lo compartido se ve en su sitio de la app de cada persona: bloque «Compra con…» en su pestaña (`__sharedZone`), y también en Agenda, Hoy y Avisos. El tablón del espacio enlaza a cada sitio.
- Pareja (`35b_pareja.js`): dentro de Mi gente, en las tres temáticas. Viene apagada: se ofrece una vez y se pone o quita en Ajustes de Mi gente. Ideas en `dates`; una cita es un `plans` con `pair: true`, así sale en Planes y en la Agenda. Sugiere planear algo a los 21 días sin citas (se cambia en Ajustes).
- `pair` es un interruptor aparte: «Compartir todo» no incluye las citas, y quien ve el ocio no las ve.
- `notebooks`, `sections` y `dates` van en un segundo envío (`NEWER`): si las rechaza, lo demás se comparte igual y sale un aviso.

## Herramientas
- `node tools/local.mjs`: la app como en internet, sin salir de este ordenador. GitHub en `http://localhost:8797/app-tdah/` (solo sirve lo que se subiría) y Cloudflare en `http://localhost:8798/`, con base de datos en memoria. `http://127.0.0.1:8798/` guarda los datos aparte: otra persona. Ayudas en `tools/prueba_compartir.js`.
- `node tools/probar_datos.mjs` (mudanza, copias, cambios de versión) y `node tools/probar_worker.mjs` (el servidor; con `"servidor TDAH.txt"`, el paso desde el anterior). `publicar.mjs` pasa las dos.
- `http://localhost:8797/app-tdah/tools/revisar.html?r=hoy,agenda&s=0.49`: varias pantallas a la vez a tamaño de móvil. En su consola, `await comprobar('jardin', null, { gardenLight: 'dia' })` repasa todas: errores, desbordes, contraste y zona táctil (en la espacial, los rótulos del cinturón salen como falso positivo).
- El navegador integrado no guarda caché ni admite receptores de avisos: para eso, Edge con `--headless=new`.
- Acuarelas y rocas: `http://localhost:8797/app-tdah/tools/acuarela/index.html` (`pintarTodo()`, `pintarRocas()`) → `src/img/*.webp`. Llevan la transparencia simplificada (pasos de 12 a 17): si se vuelven a pintar, hay que repetirlo, o pesan el doble.

## Pendiente
- Fotos en las notas: cuando haya un servidor mejor (GitHub guarda la app, no lo que escribe cada persona).
- Ideas sin decidir: abrir la app sin internet, e instalarla con su icono (ahora hay archivos sueltos donde ponerlo).
- Gamificación, cerrada por ahora.
- Sin probar: móvil de verdad, avisos reales y sincronización con el servidor real. La web y el servidor, comprobados en sus direcciones reales el 27-dic-2026 (solo mirando).
