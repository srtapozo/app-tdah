# BrainHouse: notas para Claude

**BrainHouse** (hasta la V2.74, «App TDAH»): un faro (*lighthouse*) para la cabeza, que ayuda a centrarse y a encontrar el rumbo. App web «segundo cerebro» para el día a día, sobre todo para personas con TDAH: clara, simple, siempre positiva, sin culpa. El repositorio es **público**: aquí no se escriben nombres, correos, códigos ni claves de nadie.

## Sincronizar con GitHub (norma pedida el 27-dic-2026)
- Repositorio `srtapozo/app-tdah`, rama `main`: el mismo para todas las personas y ordenadores.
- **Al empezar**: `git pull --ff-only` y `node tools/publicar.mjs --estado`. Si falta algún ajuste, decirlo.
- **Al terminar una versión** (cuando la persona ha dicho que se programe; las notas solas se pueden subir en cualquier momento): subir la versión si cambia la app (`src/version.txt` y `CHANGELOG` en `29_v_board.js`), actualizar estas notas si hace falta y `node tools/publicar.mjs "Qué cambia" "<línea de coautoría>"`, sin pedir permiso cada vez. Construye, prueba, mira que no se cuele nada privado, sube con su etiqueta y espera a verlo en la web. Contar lo que diga que falta.
- En `main` solo va lo que funciona: cada subida sale en uno o dos minutos en la web que usa todo el mundo.
- El inicio de sesión de GitHub lo hace la persona en su ventana, una vez por ordenador. Claude nunca escribe contraseñas ni claves.
- **Si alguien ha subido algo mientras tanto**, `publicar.mjs` se para. Entonces: `git checkout -- index.html web sw.js` (se generan solos), `git stash`, `git pull --ff-only`, `git stash pop`, arreglar lo que choque sin perder lo de nadie, poner el número de versión siguiente y publicar.
- Volver a una versión: `git revert`, o traer los archivos de su etiqueta (`git checkout v2.48.1.0 -- src`), y publicar como versión nueva. Nunca reescribir `main`.

## Para la próxima versión (apuntado, sin programar)
Siguiente número: V3.8.
- **Leer tickets** (V3.8; estudiado el 2-ene-2027 con dos tickets arrugados de Mercadona, que no se suben). Hoy: de uno no sale nada y del otro, tres productos de diez. La culpa es de las sombras y arrugas, y de los renglones torcidos: el precio queda casi un renglón por encima de su nombre. Con esta receta, probada fuera de la app, salen los doce productos y cuadran los dos totales:
  - Limpiar la foto antes de leerla: umbral local (Sauvola con imagen integral; lado largo 2576, radio 0,025 del ancho, k 0,2), no solo contraste.
  - Encadenar las letras hacia la derecha para encontrar cada trozo de renglón y su pendiente, quitar manchas y código de barras, y unir cada nombre con su precio siguiendo esa pendiente.
  - Componer una hoja nueva con los renglones rectos y a la misma altura (38 px; lo que va a doble altura, ensanchado) y leer esa hoja como un solo bloque (`tessedit_pageseg_mode` 6).
  - Cuatro pasadas (en blanco y negro y en gris, con más y menos margen). Con los precios dudosos, los que sumen el total, que sale varias veces en el ticket. Si no cuadra, decirlo y señalar la fila dudosa, nunca inventar.
  - La forma de leer de ahora se queda para capturas y tickets lisos (Dia): gana la que cuadre. Tarda más: que se vea por dónde va.
- **Aportar al bote, cada mes** (Estación, «Ahorro en común»): en «Aportar al bote», si es una vez o cada mes, y qué día. Ese día pregunta si se han hecho los ingresos, persona por persona («Ya está», «Todavía no»: vuelve al día siguiente). Al decir que sí queda apuntado en el bote, y a la otra persona ya no le pregunta por ese. La parte propia cuenta como prevista en Control, igual que ahora lo ya aportado.
  - La misma pregunta vale para lo que cada parte ingresa en la cuenta común (`reparto`, `contrib`), que hoy no tiene día: pedirlo también ahí (propuesto; no dijo que no).
- **El reparto de lo compartido, con el sueldo de cada cual** (`splitForm`, `34b_previsto.js`; en todas las temáticas). Lo que se calcula es qué parte del sueldo supone. Quien lo pone dice tres cosas: cuánto hace falta en total (ya viene lo previsto), su sueldo y qué % del total pone. La app dice cuánto es en euros, qué % de su sueldo supone y cuánto le queda. Ej.: 1.200 € en total, el 60 %, 720 €; con un sueldo de 1.800 €, el 40 %.
  - La otra parte pone el resto y no elige nada: en su dispositivo ve su % y sus euros, se le pide solo el sueldo y confirma. Si no le cuadra, propone otro % y vuelve a quien lo puso.
  - Cada cual escribe solo su sueldo, y no sale de su dispositivo: la otra persona ve el % del total y los euros. Sobra, pues, «Según lo que gana cada uno», donde una persona ponía los dos sueldos. «A medias» se queda como atajo.
  - Hasta que confirme, cuenta igual y se ve «pendiente de confirmar». Se vuelve a pedir si cambia el %, no si cambia el total de un mes.
- **La Estación, al poner pagos y hacer previsiones**: el mensaje llegó cortado («me gustaría que a la hora de poner pagos, hacer previsiones, etc, se…»). Falta saber el final: no suponerlo.

## Quien llega nuevo (otra persona u otro ordenador)
- Hace falta Git y Node 24, nada más. Clonar `https://github.com/srtapozo/app-tdah.git` en una carpeta propia y abrir **esa carpeta** como proyecto: así estas notas se leen solas en cada sesión.
- Con el enlace ya se puede leer, construir y probar. Para **publicar** hace falta permiso: quien lleva la cuenta `srtapozo` invita a ese usuario de GitHub (en el repositorio: Settings › Collaborators › Add people) y esa persona acepta la invitación. Cada cual entra con su cuenta; la contraseña no se comparte.
- La autoría, solo en esa carpeta: `git config user.name "<usuario>"` y `git config user.email "<número>+<usuario>@users.noreply.github.com"` (el número sale en `https://api.github.com/users/<usuario>`). El correo de cada cambio es público: con cualquier otro, `publicar.mjs` se para.
- Si en el ordenador hay varias cuentas de GitHub, decir cuál usa esa carpeta: `git config credential.https://github.com.username <usuario>`.
- Antes de la primera subida de una persona nueva, contarle que publicar cambia la web de todo el mundo y esperar su sí. Después, como siempre.
- En Claude en la nube: Node 24 está en `/opt/node24/bin` (va primero en `PATH`). Se trabaja en una rama: construir, pasar `probar_datos.mjs` y `probar_worker.mjs`, subir la rama y abrir una petición de cambios (pull request); la web cambia cuando se acepta en `main`. La nube no puede subir etiquetas: la pone la siguiente publicación desde un ordenador (`--estado` avisa si falta). Para que `--estado` vea la web y el servidor, permitir sus dos direcciones en el entorno.
- No está en GitHub: la cuenta de Cloudflare (solo quien la lleva puede poner un servidor nuevo), los datos de cada persona ni `original/`.

## Cómo se trabaja
- **Primero apuntar, programar cuando lo diga** (norma pedida el 2-ene-2027): lo que se pida se apunta en «Para la próxima versión», aquí abajo, y no se toca la app hasta que la persona diga que se programe. Así van varios cambios juntos en una sola versión. Al apuntar: mirar en el código qué pasa, decir cómo se ha entendido y preguntar solo lo que de verdad falte. Al programar: hacer toda la lista, vaciarla y publicar.
- Lo estructural se aplica siempre a todas las temáticas. Si piden algo muy concreto de una sola pero es estructural, preguntar si va en todas o solo en esa. Ante la duda, primero preguntar.
- Los cambios se firman siempre como `srtapozo`, con su correo oculto de GitHub: `git config user.name` y `user.email`, antes de subir nada. Al publicar una petición de cambios desde Claude, avanzar `main` hasta la rama (`git push origin rama:main`, sin forzar) en vez de aceptarla con el botón: el botón firma con la cuenta que lo pulsa.
- Editar `src/` y construir con `node tools/construir.mjs`. Genera `index.html`, `web/` y `sw.js` (lo que se publica, por piezas) y `App-TDAH.html` (todo en un archivo, no se sube). Los generados no se editan.
- Los archivos de `src/css` y `src/js` se juntan por orden de nombre. `__VERSION__`, `__SERVER__` y `__WEB__` salen de `version.txt`, `servidor.txt` y `web.txt`.
- **Si piden la app en un archivo** para pasársela a alguien: `node tools/archivo.mjs`. Construye, la abre suelta como lo haría un móvil (36 pantallas en cada temática, guardar, sincronizar, y un móvil que no deja guardar) y la deja en `para probar/BrainHouse-V2_57_0_0.html` (con la versión que toque). Nunca dar `index.html` solo: necesita `web/` a su lado.
- Un archivo suelto en el móvil: en iPhone solo se ve una vista previa (la app no arranca: hay que usar la web); en Android se abre con Chrome y puede que no deje guardar (`noSave`, `02_store.js`). Nunca tiene avisos con la app cerrada. Por eso `navigator.serviceWorker` se usa siempre a través de `SW` (`01_utils.js`): preguntar por él ahí puede dar error y cortar el arranque.
- Probar en el navegador integrado a 390 × 844 (móvil, lo principal) y a 1280 × 800. Datos de ejemplo: `m_sample.loadSample()`.
- Español, breve, en listas. Decir siempre que las pruebas no juzgan la sensación de uso.
- `.gitignore` es una lista de lo que **sí** se sube. Lo demás que haya en la carpeta (copias, capturas, datos exportados) se queda en el ordenador; `publicar.mjs` lo nombra. Un archivo nuevo de la app va dentro de `src/`, `tools/` o `web/`.
- `original/` y las copias del servidor antiguo (`servidor TDAH.txt`, `copia seguridad cloudflare OLD.txt`) son solo del ordenador donde empezó el proyecto: no tocar. En GitHub son la etiqueta `v2.45.0.0`.

## La web y el servidor
- **La web**: GitHub Pages desde `main` (raíz), `https://srtapozo.github.io/app-tdah/`. Solo sirve archivos: no guarda datos ni manda avisos.
- **El servidor**: Worker de Cloudflare `agenda-tdah`, `https://agenda-tdah.pozocomunicacion.workers.dev`, con una base de datos D1 (`DB`) y cuatro secretos (`SETUP_CODE`, `VAPID_JWK`, `TMDB_KEY` y `RAWG_KEY`). Sincroniza (`/api/sync`), comparte (`/api/share`), avisa (`/api/push/*`) lee las páginas vigiladas (`/api/watch`) y busca las fichas de Ocio, también desde un enlace (`/api/fichas`, V3.3 y V3.6).
- Desde GitHub y desde un archivo suelto, la app llama a ese servidor (`HOME` en `08_sync.js`). En cualquier otra dirección, al de la propia dirección.
- `servidor/worker.txt` (`cf-2.7`): además, la dirección de siempre enseña lo que haya en GitHub, para que los móviles que ya la usan no pierdan datos ni avisos (los datos del navegador van por dirección). Si GitHub no contesta, lo dice; no enseña una versión antigua. Puesto en Cloudflare el 2-ene-2027. Se cambia solo el contenido (con el conector de Cloudflare, si la persona lo pide, o pegándolo a mano): la base de datos y los secretos no se tocan.
- Los móviles guardan cada pieza con su huella (`?v=`). GitHub hace guardar todo 10 minutos: una versión nueva puede tardar eso en verse.
- Nunca probar contra el servidor real: solo leer (`/api/health`).
- GitHub admite archivos de hasta 100 MB y una web de hasta 1 GB. Lo que escribe cada persona no va ahí: va al servidor, con piezas de hasta 2 MB.

## La app de Android (V2.73, `tools/android`)
- `bash tools/android/construir.sh` deja la apk en `para probar/`. Sin Gradle ni librerías: solo herramientas de Ubuntu (las dice el propio archivo). Android 10 o más. El nombre que se ve sale de `nombre.txt`; el identificador (`io.github.srtapozo.app`) no se cambia nunca, o sería otra app.
- Es la misma web, en su misma dirección, dentro de una app. Lleva una copia dentro: se abre sin internet. `Web.java` mira si hay versión nueva, comprueba la huella de cada pieza y la usa la próxima vez: **publicar en `main` ya la pone al día**; una apk nueva solo hace falta si cambia `tools/android`.
- Los avisos los da el móvil, sin servidor (`Avisos.java`): la app le deja la lista de siete días. `entregados` tiene el mismo formato que en `sw.js`.
  - Cada hora lleva su alarma (60 como mucho; V3.2). Antes había una sola, la del siguiente, y si el móvil se la saltaba se perdían todas. La medicación va como despertador (`setAlarmClock`; se quita en Avisos) y con su canal. `Ronda.java` pasa cada cuarto de hora: saca lo que no sonó y repone las alarmas.
  - Xiaomi, Redmi, POCO y otras marcas borran las alarmas al cerrar la app si no tienen «Inicio automático» y batería «Sin restricciones». La app no puede ponérselo: lo mira (`estado`), abre la pantalla justa (`ajuste`) y lo prueba con un aviso de verdad a un minuto (`pr:`, `m_avisos`, `29d_avisos.js`). Solo vale si suena con la app cerrada.
  - Lo que sale tarde se cuenta (`tarde`) y se dice en Hoy. Sin permiso, no se apunta como enseñado.
  - La lista se manda al momento y al salir de la app: el móvil puede congelarla enseguida.
  - Sin probar en un Android de verdad: aquí solo hay un móvil simulado.
- La app habla con el móvil por `MOVIL` (`01b_movil.js`; en la web es `null`): avisos, Descargas, compartir, copiar y color de las barras. Algo nuevo que el navegador haga solo (descargas, permisos…) hay que mirarlo también ahí.
- Firma: la definitiva existe desde la V2.75 y la guarda la persona, **nunca en el repositorio**: pedírsela antes de hacer otra apk (`CLAVE=<archivo> CLAVE_PASE=<contraseña>`). Sin `CLAVE` sale una de prueba, que no se instala encima. Una apk con otra firma no se instala encima: hay que quitar la anterior, y sus datos se van con ella salvo lo sincronizado.
- Los datos del móvil van aparte de los de Chrome: se juntan con el código de sincronización.
- **Widgets** (V2.77): «Ahora toca» (`Grande`) y uno pequeño con «+» y Rescate (`Pequeno`). La app manda lo de siete días y el aspecto de cada hora (`40b_widget.js`, `m_widget`); el móvil elige qué toca (`Toca.java`, sin nada de Android: se prueba con Java en un ordenador) y lo pinta (`Widget.java`), con la app cerrada.
  - Una sola cosa y, en pequeño, la siguiente. Nunca una lista ni nada de dinero. Una toma a su hora va por delante de todo. De noche o con el día terminado, «A descansar»: solo sale lo que tiene hora.
  - Iniciar y terminar el día (V3): por la mañana, hasta iniciarlo (cinco horas como mucho), y por la noche, desde la hora de su recordatorio. Abren la app en las preguntas (`#/hoy?dia=iniciar` y `terminar`, `doneFromUrl`), igual que esos dos avisos. Con el recordatorio apagado en Ajustes, tampoco salen ahí.
  - De salud no se ve el nombre salvo que se pida (`widgetSalud`, en Ajustes › Avisos).
  - Lo que se marca espera en una lista (`hechos`), con nueve segundos para deshacer; sus avisos se callan al momento y la app lo apunta al abrirse, con el día en que se marcó (`collect`, `notifDone`).
  - Dibujos y colores: `node tools/widget/pintar.mjs` los saca de la app (`wi_*.webp`, `40a_widget.js`). Repetirlo si cambian la cabecera de Hoy o los colores. La nave es la del Hangar.

## Temáticas
- `settings.skin`: `clasica`, `griega`, `espacial` o `jardin` (`m_theme`, `07_theme.js`). `__space()`, `__garden()` y `__greek()` dicen cuál está activa; preguntar siempre a `__skin()`, nunca a `settings.skin` (con el sorteo no es la misma). `settings.eris` se mantiene a la vez por compatibilidad.
- Paletas (solo clásica): Bosque, Lavanda y Noche; sin elegir, sigue el modo oscuro del dispositivo. Fondos: Liso, Vidrieras, Hojas, Acuarela y Mi imagen.
- Vidrieras (V2.71, `13_vidrieras.css`, `vidOn` en `07_theme.js`): un animal por pantalla (Hoy, dragón; Avisos, fénix; Mi espacio, Agenda y todo lo demás, unicornio; el grifo se quitó en la V3: parecía un pollo) y, en Hoy, una capilla con ocho momentos de luz que se funden (`vidScene`, `41_app_arranque.js`). Ponen sus colores, no los de la paleta; de noche de nueve a siete, con el modo oscuro o con la paleta Noche. Todo texto suelto lleva placa. Dibujos: `tools/vitral/pintar.py`; las criaturas comparten geometría (miembros, hojas y el mismo abanico de alas): si se añade una, que salga de ahí.
- Nombres de cada módulo por temática: `m_names` (`07_theme.js`). Ilustraciones y escena del Jardín: `13b_jardin.js`; estilos: `04_jardin.css`. Lo común a todas: `03_comun.css`.
- Griega (V2.57): medallones de cerámica e iconos en `13c_griega.js` (`m_griega`), estilos en `11_griega.css`, El ánfora (la bandeja) en `15c_anforas.js`. El fondo, la costa de Ítaca, sale de `node tools/griega.mjs` (escribe `10_griega_fondo.css`, no se edita a mano): dibujos dentro del CSS, sin archivos aparte. Títulos bien oscuros, que se lean sobre el mar. De noche, constelaciones: de nueve a siete o con el dispositivo en oscuro (`greekLight`); fondo liso en `greekBg`.
- En la Griega, cada nombre lleva debajo el de siempre (`m_names.plain`). Lo que no tiene sitio para los dos (pestañas, botones) lleva el de siempre.
- La travesía de Hoy y los libros de Avisos son solo de la Griega (V2.63). En la Clásica, Hoy lleva el rincón de lectura (`winScene`, `41_app_arranque.js`; `src/img/rincon_*.webp`: día, de 18 a 21 h y noche, sin efectos encima) y Avisos, un corcho.
- Espacial (V2.72): lo dibuja `m_espacio` (`13d_espacio.js`) y lo viste `14_espacial.css`, que va después de lo antiguo y manda. Imágenes: `tools/espacio/pintar.py` (nave, planetas, agujero negro y Estación hechos con luz calculada).
  - Una sola nave en toda la app, la del Hangar: `nave.webp` trae la luz por partes y `paint` la colorea al vuelo (`--nave`). Nada de emojis de cohete. `nave({ fuel })`: la llama crece con el combustible.
  - Un mundo por módulo (`WORLDS`, mismo orden que `mundos.webp`), con su icono en la esquina. Un módulo nuevo necesita el suyo.
  - Hoy (`orbit`): cuatro cielos que se funden con la hora, sol que sube y baja, y de noche luna y aurora.
  - Claridad: nebulosa solo arriba, paneles casi opacos y estrellas que no crucen el texto. Movimiento suave (motor, estrellas, radar, destello al completar), sin él con «Reducir animaciones».
  - Menú de abajo: los cuatro objetos de siempre con un solo trazo.
- Nombres normales (V2.63, `settings.navPlain`): se pregunta al empezar y se cambia en Ajustes › Apariencia. Vale para todos los menús; los iconos no cambian (`plainify`, `07_theme.js`).
- En la bienvenida, «Sorpréndeme» (V3.2) deja el sorteo puesto desde el principio.
- Una distinta cada día (V2.57, `settings.skinDia`: `on`, `pool`, `d`, `v`): de serie apagado y sin la Clásica en el sorteo. Sale cada una una vez antes de repetir, nunca dos días seguidos la misma, y la misma en todos los dispositivos (`drawn`). Con el sorteo puesto, tocar una temática la cambia solo por hoy.
- La cabecera (atrás circular y título) la unifica `unifyHead` en `41_app_arranque.js`. El icono grande del «+» sale de `third()` en `39_boton_mas.js`.

## Decisiones tomadas
- Hoy: botones de iniciar/terminar día, la hora, «Ahora toca» y debajo todo lo del día, sin ocultar nada; los carteles, al final.
- En Hoy cada cosa sale **una sola vez** (V2.55): la gente, solo en su tarjeta (corta: lo de hoy, una propuesta y lo siguiente); un aviso por el que ya se pregunta arriba no se repite en la lista (`__noticeHide`). Antes de añadir algo a Hoy, mirar que no esté ya.
- Cabecera de Hoy (V2.75.1): lleva lo mismo en todas las temáticas y fondos: fecha, saludo, Bandeja, Cuaderno y Personalización arriba (en el móvil, los botones a la altura de la fecha y el saludo debajo, en una línea); el dibujo; y debajo la hora (`#clock`) y lo que queda (`#dayleft`), que se actualizan solos. Una cabecera nueva, también. En Vidrieras, una sola placa con el nombre de la luz (`VID_TXT`); `__winTick` hace avanzar la luz sin repintar.
- «Configuración» se llama «Personalización» (V3.1; la ruta sigue siendo `#/ajustes`). Se entra desde Hoy, no desde Perfil: el botón va en el color de la temática y, en pantalla ancha, con su nombre. Los ajustes de cada módulo siguen siendo «Ajustes». Donde estas notas dicen Ajustes › Avisos, Apariencia o Módulos, es esa pantalla.
- El día anterior (V2.55, `pastView`, `14_v_today.js`, `#/hoy/<fecha>`): «Ver ayer» en Hoy, hasta una semana atrás. Lo que se marca ahí cuenta para ese día (`completeTask` con `day`, `health.log` con `data-date`, rutinas, agua) y se puede terminar ese día.
- Cabecera de Hoy en la clásica (V2.56, `14b_odisea.js`): la travesía del día. El barco va del puerto (inicio del día) a Ítaca (fin); cada isla es algo con hora (las tomas y hábitos diarios, no) y dice qué es al tocarla. Sin nombres a la vista, para no repetir lo de la lista. El cielo cambia con la hora («Canto III · El mediodía»); el mar, con la paleta. No lleva sol a propósito: ya lo tiene el Jardín.
- Terminar el día: con «Otra» se escribe la emoción con palabras propias; se guarda en `end.emo` tal cual.
- Anclaje: cada cosa de la lista puede llevar un enlace (`link`), con un icono al lado que lo abre. Los enlaces pegados pasan siempre por `linkOf` (`01_utils.js`), que solo deja http y https.
- El desplegable de categoría de cada aviso se queda (si no, se olvida). Houston se queda en la clásica.
- La gamificación no se toca por ahora (tendrá otro nombre).
- Botón «+»: cuadrado redondeado en la espacial, redondo en las otras.
- Nombre y logo (V2.75): «Brain» del color del texto y «House» en ámbar, más oscuro sobre fondo claro (`--casa`). El dibujo está una sola vez, en `tools/logo/partes.json` (el original pasado a vectores); `node tools/logo/pintar.mjs` lo reparte: `03b_logo.js`, icono de la pestaña, app de Android y SVG. Dos tamaños: el completo (bienvenida y pie de Ajustes) y uno con menos detalle para lo pequeño (barra de arriba, pestaña y avisos). Siempre sobre su azul noche.
- Siguen llamándose como antes, a propósito: el repositorio y su dirección (`app-tdah`: cambiarla dejaría a cada móvil sin sus datos), `App-TDAH.html` (solo al construir) y el nombre del servidor (`agenda-tdah`).
- Rescate (V2.74): arriba, pegado al nombre de la app y no entre los botones de la derecha. Salvavidas naranja con un borde de luz que late despacio (`buoy`, `03_icons.js`; `.rescue-btn`, `05_sistema.css`), igual en todas las temáticas; quieto en su pantalla y con «Reducir animaciones».
- En el Jardín nada se marchita: lo pendiente es un brote y lo hecho, una flor. El fondo tiene que hacer sentir la primavera al abrir. Corcho (Avisos) y libreta (Cuaderno y Compra), solo ahí.
- Espacial: «Mi espacio» es «Puente de mando» y «Hoy» es «Órbita».
- Avisos de una tarea: un solo interruptor (`task.avisos`) para la tarea y sus pasos; suena si tiene fecha y hora. Las tareas anteriores sin ese campo siguen como antes.
- Semana vista, siempre literal (V2.69.1; repetido el 2-ene-2027): de hoy al mismo día de la semana siguiente, los dos incluidos. Nunca de lunes a domingo ni «hasta el domingo».
- Lo que no se comenta de una lista, se da por bueno.
- Avisos en la clásica (V2.56, `29b_olimpo.js`): cada categoría es un libro con su dios. Manda el nombre de siempre; el dios acompaña. Los libros son los mismos botones (`cork.f`, `rd.two`) que en el Jardín son píldoras. Una categoría nueva necesita su dios en `DIOS`.
- Cesta de semillas (V2.56, `15b_semillero.js`): cada idea crece sola con los días (0, 1, 4 y 10) y siempre es la misma planta. Lo más viejo es lo más bonito: nunca se marchita. Ocho macetas como mucho; todas, en la lista. En la maceta va una palabra clave (`task.kw` o la que sale del título, `word`; V2.69.2), que se cambia al tocarla; la misma en las ánforas y en el cinturón (V2.70). Dibujos: `semillero.webp` (`pintarTodo(['semillero'])`).
- El menú de abajo es siempre el general, en todas las pantallas. Los apartados de un módulo van arriba, bajo el título (también en Misión ERIS desde la V2.50).
- «Carta» solo en el menú de abajo; dentro, «Carta de navegación» (`SHORT`, `07_theme.js`).
- Deslizar en la Agenda cambia de mes, en Lista, Horas y Semana. Las flechas del teclado, de día o de semana.
- Notificaciones en la web: con la web abierta o al abrirla. Con la app de Android, siempre. No se cambia el servidor para esto.
- Avisos (V2.55, `09_notify.js`): al volver a abrir la app, `catchUp` enseña en un solo aviso lo que tocó mientras estaba cerrada (hasta 12 horas) y nadie enseñó. `sw.js` apunta lo que va enseñando (caché `avisos`) para no repetirlo. La lista se manda al servidor solo si ha cambiado o cada seis horas (`pushSent`): mandarla con cada toque gastaba el tope diario de Cloudflare. En Ajustes › Avisos se ve cuándo se mandó, cuándo llegó el último y qué mirar en el móvil.

## Sistema visual (V2.47, `05_sistema.css`)
- Letra: `--t1` a `--t5` (13, 14,5, 16, 19 y 26 px), nada por debajo de 12. Espacios `--e1` a `--e5`. Esquinas `--r-card` y `--r-item`.
- Botones: principal, suave (`soft`), texto (`ghost`) e icono; normal y `sm`. En las cabeceras, «+ Lo que sea» se convierte solo en un círculo «+» (`unifyHead`).
- Pestañas (`.seg`) para cambiar de vista; píldoras (`.chip-btn`, `.seg.small`) para filtrar.
- Campos de fecha y hora con `data-change`: al escribir con el teclado el navegador avisa en cada cifra. `41_app_arranque.js` espera a salir del campo, a Intro o a una pausa, y no repinta mientras. No saltárselo con un `change` propio.
- Zona táctil de 44 px, con `::before`/`::after` si el dibujo es menor. Pantallas vacías: `empty()`.

## Datos: que nadie pierda nada
- Al unir un código o traer una copia, `store.meet()` junta los dos sitios: en lo que existe en ambos (ajustes) manda el que tiene mucha más vida, y los espacios compartidos se suman. Sin eso, un móvil recién estrenado pisaba los ajustes del de siempre (hasta la V2.48.0).
- `load()` conserva lo que no conoce, para poder volver a una versión anterior. Con colecciones nuevas, la sincronización lo pide todo una vez (`cols`).
- Una colección nueva: añadirla a `COLLECTIONS` (`02_store.js`). El servidor admite cualquier nombre en minúsculas de hasta 20 letras.

## Cuadernos, Pareja y compartir (V2.48)
- Colecciones que viven solo en el espacio, no en los datos de nadie (`MONEY`, `putMoney`): el dinero, `previsto`, `reparto`, `votos` y `valora`. Una colección o un campo nuevo en lo compartido: añadirlo a `SHAPE` y subir el número de `v` en `syncSpace` (8 desde la V3.7), o quien tenía una versión anterior no lo recibiría nunca.
- Cuadernos (`33_cuaderno.js`, estilo Notejoy): cuaderno → apartados → notas, los tres con nombre. Colecciones `notebooks` y `sections`; cada nota lleva `nbId` y `secId`. Las notas de antes, sin `nbId`, salen en «Mis notas». Rutas `#/bandeja/cuaderno/<libro>/<nota>`.
- Se comparte el cuaderno, el apartado o la nota suelta (`shareId`, se hereda hacia dentro: `inScope`, `34_compartido.js`). Las notas del psicólogo (`psi`) no se comparten nunca, tampoco dentro de un cuaderno compartido.
- Lo compartido se ve solo en su módulo (V2.52), mezclado con lo propio y con la marca «Con …» (`__shared`, `34_compartido.js`): Hogar, La nevera, Ocio, Cuadernos, Mi dinero, Pareja, Agenda, Hoy y Avisos. En Compartido no hay contenido: con quién, qué se comparte, los códigos y, si falta algún módulo por activar, el botón para activarlo.
- Quien entra con código de editor elige dónde se apunta lo que escribe en la compra y la despensa (`destOf`: en lo de los dos si no dice otra cosa, y se recuerda). En lo demás hay un «+ Con …». Con código de lector no hay botones.
- Pareja (`35b_pareja.js`): dentro de Mi gente, en las tres temáticas. Viene apagada: se ofrece una vez y se pone o quita en Ajustes de Mi gente. Ideas en `dates`; una cita es un `plans` con `pair: true`, así sale en Planes y en la Agenda. Sugiere planear algo a los 21 días sin citas (se cambia en Ajustes).
- `pair` es un interruptor aparte: «Compartir todo» no incluye las citas, y quien ve el ocio no las ve.
- `notebooks`, `sections`, `dates`, `mensajes`, `cosas` y `hitos` van en un segundo envío (`NEWER`): si las rechaza, lo demás se comparte igual y sale un aviso.
- Mensajitos (`mensajes`, V2.49): los escribe una persona y los ve la otra en «Hoy». `every`: `u` (solo un día, V2.50), un número de días o `m`; `time` es opcional: con hora, no se ven ni avisan hasta entonces; sin hora, se ven todo el día y avisan a las 9:00. El aviso no enseña el texto. Corazoncito rojo en «Hoy» (`__loveDot`) hasta que se abre esa pantalla.
- El sitio de los mensajitos (V2.51, `#/gente/pareja/mensajitos`): «Mensajitos» en la clásica, «Frecuencia Corazón» en la espacial y «Flores prensadas» en el Jardín. Enviados y recibidos; quien recibe nunca ve los que aún no le han llegado. Lo recibido no se reescribe: al cambiar uno que ya ha llegado, el de antes se cierra (`end`) y empieza otro (`start`). «Dejar de enviarlo» lo conserva; «Borrarlo del todo» lo quita para los dos.
- Mensajitos, solo dentro de su sitio (V2.55): en Pareja hay una puerta, sin textos. Cada uno sale una vez: en «Programados» mientras le quede alguna vez por llegar (`live`) y, si no, en el historial.
- Ideas (V2.55): «Idea para dos» pide el nombre y, si se quiere, día y hora (con día se crea también la cita); lo demás va en «Más detalles». Sin rellenar, el precio es `''`, no «Gratis».
- Ya la hicimos (V2.55, `doneSheet`): día, número de cita y una carita por persona (`plans.rate`: `o` y `g`, como en los pasos). La idea descansa (`resting`): las de casa y las baratas (gratis o €), dos meses y medio; las demás, un año y solo si gustaron o no se valoraron. Si a alguien no le gustó, no vuelve sola. `dates.last` se rehace con `fixLast`; `dates.free` la saca antes de tiempo.
- Numerar las citas (V2.55): apagado de serie, en Ajustes de Pareja, y cada persona elige (`citasNum`). Por cuál van es de los dos (`hitos/cuenta`). Las hechas guardan su número (`plans.num`); las que tienen día siguen la cuenta por orden (`numbers`). En la 25, 50, 75, 100 y luego cada 50 propone ideas especiales (las de `IDEAS` con un 1 al final, que no salen en ningún otro sitio).
- Hitos (V2.55, colección `hitos`, `#/gente/pareja/hitos`): «Hitos», «Hitos de la misión» y «Hitos en flor». Los ven los dos. El nombre de una idea o un hito de la app nunca supone el género de nadie.
- Pasos de una cita (V2.51, `plans.steps`): día, hora y `who` (`o` = quien creó el espacio, `g` = la otra persona, vacío = los dos). Los ven los dos en Pareja; en Hoy, Agenda y avisos solo salen a quien se encarga (`__pairSteps`, `__pairSchedule`).

## Ocio (`26_v_personal.js`; portadas y datos, V3.1 y V3.3, `25b_fichas.js`)
- Cinco tipos (V3.2): serie, peli, anime, libro y juego. Lo que se ve va en minutos, lo que se lee en páginas y lo que se juega en horas (`UNIT`). Las consolas no se mezclan con las plataformas.
- Tres bases: libros, Open Library (sin clave, desde el propio dispositivo); series, pelis y animes, TMDB; videojuegos, RAWG. Las dos últimas piden clave: pregunta el servidor (`/api/fichas`), que las tiene como secretos. Nunca en el código ni en una respuesta.
- Sale solo el texto buscado, al tocar el botón, nunca al escribir ni al abrir una ficha. El servidor no apunta las búsquedas.
- Series: la duración es la suma de sus capítulos, sin los especiales. Se apunta entera o por temporada (`temp`). Anime: animación, primero la japonesa.
- De qué va y dónde verla (JustWatch, España; solo suscripción o gratis) se piden al tocarlo y no se guardan.
- `media.cover` es «origen:archivo» (`ol:`, `tm:`, `rw:`), nunca una dirección; `isCover` lo comprueba también en lo compartido, y cada tipo solo enseña las de su base. `media.src` es el número de la ficha. La imagen se enlaza, no se guarda: sin internet queda el dibujo.
- **Lo que piden a cambio, no quitarlo**: el logo de TMDB sin cambiar y más pequeño que el nuestro, su aviso en inglés y los enlaces, al pie de Personalización (`about`); y el nombre con enlace en cada pantalla donde se vean sus datos (`credits`; RAWG lo exige en todas).
- TMDB no deja guardar sus datos más de seis meses: `renew` los vuelve a pedir a los cinco (`media.fd`) y, si no puede, los quita antes de cumplirlos. El título y los minutos son de la persona: se quedan.
- Lo ya escrito no se toca: solo se rellena lo vacío. En algo ya apuntado, tampoco el título.
- **Desde un enlace** (V3.6, `fromLink`; en el servidor, `deEnlace`): los de TMDB, IMDb y RAWG, por su número; Open Library, desde el dispositivo; lo demás, leyendo solo esa página (lo que publica para compartirse). Si el título y el año casan con TMDB o RAWG, mandan sus datos. El enlace queda en `media.web`.
  - Solo páginas públicas por https y solo desde la app; nunca direcciones de dentro de una red, tampoco tras un salto. Si una página no deja leerla, se dice y se sugiere por el título: no se busca la vuelta.
  - El cartel de una página así, o una imagen propia, se guarda en el apunte, en pequeño (`data:image/jpeg`, unos 15 KB; `MINE`, `shrink`), con un tope en total (`full`): los datos van en `localStorage`, que es pequeño. El servidor solo deja pasar las imágenes que ha encontrado él (`sello`). `renew` no toca las propias.
- Buscar: hasta 20 resultados y, con el año detrás («Título 1999»), también los de ese año (`conAnyo`).
- **Valoración** (V3.6, `rate`, `26_v_personal.js`): se guarda siempre de 0 a 5 con decimales (7,5 de 10 es 3,75), así vale lo de antes y lo compartido. Cómo se ve lo elige cada persona (`settings.ocio`: `stars` 10 o 5, `half`; de serie, 10 con medias). Si no se toca, no se redondea.
  - Una por persona (V3.7): la mía, en lo mío, es `media.mia` (no viaja en la ficha); en lo compartido, cada cual tiene su apunte en `valora` (`<id>-o` y `<id>-g`), para que dos a la vez no se pisen. `media.rating` es la de antes: vale para los dos hasta que cada uno ponga la suya, y ya no se escribe. Leer siempre con `rate.mine` y `rate.theirs`.
- **Con quién** (V3.6, `media.quien`, `withWho`): nombres sueltos, nunca la ficha ni su número. Con quien se comparte va como «@o:Nombre» (quien creó el espacio) o «@g:Nombre» (la otra persona), para que cada cual lea el nombre del otro. Si la vio solo una, a la otra le sale «Vista por …», y valorarla no la mete ahí. El campo `con` no se puede usar: en lo compartido ya es «con quién es».
- Se dice «Películas», no «Pelis» (V3.6). Por dentro el tipo sigue siendo `peli`.
- Los planes no están en Ocio (V3.6): solo en Mi gente. Con Mi gente apagado, la pestaña Planes vuelve a salir en Ocio para no perderlos.
- Género (V3.5, `media.gen`, `GEN`): lo da TMDB (el servidor lo traduce a los nombres de la app) o se pone a mano (`genMine`, que TMDB ya no cambia). Lo apuntado antes se completa solo (`renew`). «Romcom» no se guarda: es romance y comedia a la vez.
- Quien entra con código usa el mismo editor y buscador (`media.shared`), y se guarda en lo compartido.
- **¿La vemos?** (V3.5, `34c_vemos.js`, `#/ocio/vemos`): las pelis pendientes de lo compartido, una a una. La puerta sale en «Mi lista» solo si se comparte el ocio y hay algo pendiente.
  - Un «no» no sale nunca de los datos de quien lo dice (`settings.vemos.no`) y vale solo para esa ronda (V3.6): ese día y con ese filtro. Vuelve al elegir su género, con «Otra ronda» o al día siguiente; apartarla un mes no gustó. Al espacio solo viajan los síes (`votos/<peli>-<o|g>`, uno por persona: en el mismo registro, dos votos a la vez se pisarían). En pantalla, solo las coincidencias: nunca enseñar lo que ha dicho la otra persona ni cuántas le quedan.
  - `votos/hoy` es la elegida para esa noche: la ven los dos. Con código de lector, solo mirar.
- Descartadas: Google Books (sus condiciones no encajan) y TheTVDB (la persona prefirió TMDB).

## Mi gente (V2.52, `35_gente.js`)
- Cada ficha tiene notas (`people.notas`: le gusta, no le gusta, regalo, otra) y aniversario (`anniv`). Salen donde los cumpleaños. No se comparten nunca.
- Pareja se vincula con una ficha (`settings.gente.parejaPid`): enseña su cumpleaños, el aniversario y cuántas notas hay. Cada persona vincula la suya.
- «Los próximos días con mi gente» (V3.7, `prox` en `m_names`, un nombre por temática; en Hoy y dentro): a semana vista. Los cumpleaños con más antelación (Ajustes), en «Más adelante», con su «Ya está» y cuánto falta; «Me gustaría» y las propuestas, en «Cuando te apetezca».
- Recordatorios de la gente (V2.56, `askRow`): todos iguales, con «Ya está 💛» (con fecha, de cada semana, cosas que tener presentes, cumpleaños y aniversarios). En un cumpleaños, antes de su día solo descansa: ese día vuelve (`people.ok`).
- Planes con amigos (`35c_amigos.js`): «Planes con amigos» en la clásica, «Salidas de la tripulación» en la espacial y «Tardes en el jardín» en el Jardín. En Mi gente es solo un botón (V2.55); dentro (`#/gente/amigos`) hay tres apartados: sacar un plan, ideas y ya hechos, con quién. Las ideas van en `ideas`; un plan es un `plans` con `amigos: true` y `con` (las personas). La pareja vinculada no sale en el sorteo.
- Aquí van también los planes sueltos, los de Ocio de antes (V3.6, `loose`; sin `amigos` ni `pair`), y los que comparten conmigo, con su casilla (`__planRow`). Un plan nuevo es de amigos (privado) salvo que se marque «Que lo vea también …», que lo guarda suelto: esos sí viajan con el ocio.
- Los de amigos son privados: `scopeOn` los deja fuera de lo compartido aunque esté «Compartir todo» (podría ser una fiesta sorpresa).
- Sugiere uno en Hoy a los 14 días sin planes (se cambia en Ajustes). La idea y la persona son las mismas todo el día (`seed`).

- Círculos (V2.55, `35a_circulos.js`): «Círculos», «Escuadrones» (hasta la V3.4, «Constelaciones») y «Ramos». Colección `circulos` (nombre y dibujo); cada persona guarda en `people.circ` en cuáles está, y puede estar en varios. En Mi gente, las personas salen por ramas. El selector «¿Con quién?» (`picker` y `bind`) busca por nombre o por grupo: al tocar un grupo sale solo su gente y se marca quién viene. Son privados: no se comparten.

## ¿Dónde puse…? (V2.53, `35d_donde.js`)
- Módulo propio (`donde`): «¿Dónde puse…?» en la clásica, «Baliza» en la espacial y «El escondite de la ardilla» en el Jardín. Viene apagado (`OFF`, `32_basic.js`) y se ofrece una vez (`settings.donde.visto`). Apagado desaparecen botones y avisos, y no se borra nada.
- Se entra desde un botón a la vista en Hoy y en Mi espacio, desde «Más opciones» del «+» y desde Rescate (también en ahorro de batería). Siempre es la misma hoja (`quick`): al escribir busca y, si no está, guarda.
- `muebles`: `kind`, `room` y filas de huecos (`rows`: cajón, puerta, balda o caja). La habitación es obligatoria, salvo en lo que ya es un sitio (coche, mochila, trastero). El nombre se pone solo (`full`); dos iguales en la misma habitación piden distinguirse.
- `cosas`: en un hueco (`mId`, `hId`) o en un sitio escrito (`place`). `place` guarda siempre el camino en palabras: al cambiar un mueble, `resync` lo pone al día. Quitar un mueble no borra lo de dentro.
- Buscar (`find`): tildes, plurales, erratas y palabras parecidas (`SYN`). Si algo se buscó con otra palabra, pregunta si también se llama así (`aka`).
- «Terminar de rellenar más tarde» (`todo`, `askAt`): pregunta una hora antes de acabar el día o, si ya pasó, al empezar el siguiente. «Recuérdamelo el…» es `remind`. Los avisos no dicen qué es ni dónde está.
- Cada cosa es de quien la apunta, también con «Compartir todo». Si se comparte (`shareId`), viajan el nombre, las otras formas de llamarla y el sitio en palabras; nunca el mueble, las notas ni el recordatorio. Quien no la creó no puede borrarla.
- Búsqueda acompañada (V2.54, `hunt`): un sitio cada vez, se tacha lo mirado y se puede dejar para luego. Sale al no encontrar algo y en «No está ahí». Orden (`huntPlaces`): lo que añade la persona, donde hay cosas parecidas, habitación a habitación y los sitios de siempre (`USUAL`). Se guarda solo en el dispositivo (`dpHunts`, ocho como mucho); en Hoy se ve tres días y luego solo en el módulo. Al aparecer, propone el primer sitio donde se miró.
- «Se lo dejé a…» (V2.54, `cosas.loan`: `pid`, `name`, `d`, `back`): el sitio de siempre no se borra, y «Ha vuelto» lo recupera (`homeOf` es el sitio; `placeOf`, lo que se enseña). El día `back` pregunta en Hoy, en la Agenda y con un aviso que no dice qué es; «Aún no» lo deja para dentro de dos semanas. Si la cosa está compartida, la otra persona ve «Lo tiene …», y si la mueve, deja de estar prestada.
- La pantalla va con botones (`body`; V2.56, y en las tres temáticas desde la V2.56.1): Lo último, Importante, cada habitación (con muebles, con cosas o añadida a mano en `donde.rooms`; «Dormitorio» de serie), Otros sitios y «Otra habitación». «Importante» (`cosas.imp`; en lo que me comparten, `donde.imp`) es solo de quien lo marca y nunca viaja.
- En Hoy, al lado del botón, «Muebles» lleva a todos los muebles (`#/donde/muebles`, V2.55). Solo sale si hay alguno.
- Para después, si se usa: fotos (cuando haya otro servidor).

## El faro: tutorial (V3.2, `39c_faro.js`, `15_faro.css`)
- El faro del logo ilumina el botón del que habla. Azul noche en todas las temáticas.
- Primeros pasos (`PASOS`): cinco, haciéndolos de verdad; cada uno se da por hecho solo (`hecho`). Solo se puede tocar lo iluminado. Mientras hay una hoja o el menú del «+» abiertos, el faro se aparta.
- Paseos (`TOURS`): dos o tres paradas por módulo. En una instalación nueva, una tarjeta la primera vez que se entra. A quien ya usaba la app se le ofrece una vez en Hoy; después, solo en la Guía de Personalización.
- Siempre se puede dejar para luego. Un módulo nuevo necesita su paseo, y si cambia un botón señalado (`s`), cambiarlo también aquí.

## Mi dinero (V2.50, `31_eris.js`)
- No se presupuesta a más de 12 meses vista (`lastKey`).
- La ✕ (tarjetas y «Preparar próximos meses», V2.64.1, `removeBudgeted`) quita desde ese mes; lo anterior y lo pagado se quedan, y lo gastado pasa a «Sin presupuesto». «Este mes no» solo apaga ese mes (`plans.off`) y limpia lo que el mes tuviera guardado.
- Borrar (Ajustes del módulo): siempre enseña qué se borra y qué se queda, y pregunta antes; «Todos», dos veces. `affected()` decide a la vez lo que se enseña y lo que se borra: no separarlos. Todo se puede deshacer (`undoable`).
  - Un mes completo. Si es el actual, se quedan las aportaciones a misiones, las deudas y los gastos compartidos. En los demás se borra todo lo del mes, pero nunca cambian el saldo de misiones y deudas ni las cuentas con otras personas (`erisWiped`).
  - Presupuestos: lo previsto de un mes, o de este en adelante. Lo ya apuntado se queda. Una deuda solo pierde su cuota (`offFrom`); en Gravedad se puede volver a poner.
- Cada año en el mismo mes (V2.70): `every: 12` y `yr`, el mes desde el que es anual; lo de antes de `yr` sigue saliendo todos los meses (`yearly`, `monthly`, `repKind`).
- «Dónde cuenta» (V2.70) se elige también en «Preparar próximos meses»; se recuerda por nombre (`erisGrp`).
- Mes en negativo (`shortCard`): lo primero es decir si tirando de misiones se llega a todo el mes. Solo las propias y en euros; nunca las compartidas. Lo sacado entra como ingreso con `pull`: si se borra, vuelve a su misión.
- Sobrante (`leftInfo`): se pregunta los primeros 15 días del mes siguiente, en Mi dinero y en Avisos. La respuesta se guarda en `erisLeft`.

- **Misiones prioritarias** («Reserva para lo anual» fuera de la espacial; V3.7, `fundRows`, `fundAt`, `31_eris.js`): un solo bote para los pagos con `every: 12`. Apagado de serie, en Ajustes del módulo (`erisFund`: `on`, `no`). Un bote y no uno por pago, para que sea una cantidad y un toque al mes.
  - Lo apartado sigue en `erisReserve`, con `b: 1` (`m: ''` si no sale de ningún mes). `status` ya lo descuenta cuando llega el pago, así que nunca cuenta dos veces; los meses que vienen cuentan lo que se irá apartando. Apartar no sale en la Bitácora: el gasto es el pago.
  - Si un mes no se aparta, se reparte entre los que quedan. Si el pago costó menos, lo que sobra pasa al del año siguiente (`savedFor`). Lo de un pago que ya no está queda «sin destino» y se reparte o se devuelve. Apagarlo no borra lo guardado.
  - Es lo último de lo que se propone tirar en un mes en negativo (`lastResort`). Entra la parte de los anuales de casa solo si lo de casa se descuenta por partes (`homeMode` `parte`): en la cuenta común ya van en el reparto.
  - No es lo mismo que «Presupuestos anuales» (`erisAnnual`), que es un tope para el año.
- **Bitácora** (V3.7): lo mío y lo de la Estación, cada uno con su color (`--sc-personal`, `--sc-casa`) y siempre con la palabra al lado. La leyenda filtra (`logSc`). Solo sale si hay algo de los dos.
- **La cuenta común** (V3.5; rehecha en la V3.7, `34b_previsto.js`, `m_previsto`): cualquier pago, no solo facturas. Se ve como Control, con las mismas piezas (`m_eris.ui`): si cambia lo personal, cambia aquí. Hasta 12 meses; lo ven y lo cambian los dos.
  - `previsto`: ingreso (`in`), pago (`bill`) o presupuesto (`pot`), con `g` (dónde cuenta: `sv`, `art`, `esc`, `deu`), `day`, `from`, `to`, `every` (1 o 12), `at` (mes en que se apuntó), `ov` (un mes), `steps` (desde un mes) y `off`.
  - Lo de verdad sigue en `bills` y `contrib`. «Hecho» lo apunta allí con `pid`; lo que se llama igual también cuenta como llegado. Así nada suma dos veces. En los meses pasados no se enseña lo que no se confirmó.
  - **Presupuesto conjunto** (`budget`): lo que suman los pagos y presupuestos previstos, o una cantidad puesta a mano. De ahí sale cuánto pone cada parte (`reparto`, un solo registro: a medias o por porcentaje; «según lo que gana cada uno» se guarda como porcentaje). Un % del sueldo suelto no servía: no decía si llegaba.
  - Con reparto, lo anual se va dejando mes a mes (`yearly`), y lo que alguien paga directamente ya cuenta como puesto.
  - Lo que me toca ingresar cuenta en mi Control (`mine`, `myPlan`, `houseOf`).
  - Los sueldos no salen del dispositivo (`shareMoney.sal`): solo viajan el porcentaje y los importes.

## Avisos, Salud y La nevera (V2.51)
- Radar y Avisos: el dinero nunca va en «Todo», en las tres temáticas (V2.54.1): mezclado, confirmar pagos agobiaba. Tiene su propio botón, junto a «Todo», y no se combina con las demás categorías. Su número (`toConfirm`) cuenta solo lo que hay que confirmar ya. En Ajustes, cada persona elige si además salen las otras categorías, varias a la vez (marcarlas todas es «Todo»), o solo esos dos botones (`rdMode`). Lo marcado se recuerda en cada dispositivo.
- Comprar medicación (`compra`, 🛍️) no se confunde con tomarla (💊). También se reconoce por el nombre (`isBuy`, `06_core.js`): el icono sale siempre de `healthIcon`, no de `HEALTH_KINDS`.
- Medicación con varias horas (V2.54.2): `health.one` dice si son la misma toma recordada hasta apuntarla (`true`) o tomas distintas (`false`). Sin contestar, cada hora cuenta como una toma y se pregunta al apuntar la primera (`askDose`, `40_v217.js`): nunca suponer que es la misma, porque se dejaría de avisar de una toma de verdad. Con la misma toma, al apuntarla no vuelve a salir ni a avisar ese día; si se desmarcó algo, se sigue recordando solo lo que falta. Hoy, Salud, Agenda y avisos lo sacan todos de `dosesOn` y `doseOpen` (`06_core.js`).
- Revisar la despensa: en Ajustes de La nevera, apagada hasta que se elige. Es una tarea del hogar más (`rev-despensa`).
- Caducidades (V2.56.1, `23b_v_caduca.js`): la tarjeta es de Hogar y sale, ahí y en Hoy, **solo el día en que caduca** (si no se abrió la app, el primero que se abra después, dos como mucho). Notificación tres días antes y ese día. En Avisos y Radar, desde siete días antes, con la categoría de Hogar; en la Agenda, en su día; en La nevera, toda la semana. No se guarda ninguna tarea: sale de la despensa (las `cad-…` de antes se borran solas). «Ideas»: primero sus recetas y platos, luego `IDEAS`; se ponen en el menú el día que se elija. De lo ya caducado no se propone nada.
- Ya no se pregunta por los rollos de papel.
- Lo que no se vuelve a comprar (V3.2): la primera vez que algo se acaba, pregunta (`askAgain`) y lo recuerda en `prodmem.re` (`si` o `no`). Con `no`, no vuelve solo a la lista (`auto` en `addToShopping`) ni sale en «Toca reponer»; a mano, siempre. Se recupera en Ajustes de La nevera.
- «Comprar hoy» (V3.4, `todayTab`): se escribe ahí mismo o se marca, y la foto (`showTicket`) sale con un toque, sin hoja de por medio. Es la misma lista que «Necesito» con una marca de un solo día (`shopping.today`), que viaja en lo compartido; con código de lector, se queda en el dispositivo (`shopHoy`). Sin nada marcado, la foto es de toda la lista: nunca se queda en nada. Una sección desconocida cuenta como «Otros» (`secOf`): antes ese producto desaparecía.
- Cuánto trae el envase (V3.5, `22b_envase.js`, `m_envase`): `size` («500 g», «6 x 1 L», «12 uds»), aparte de la cantidad. El precio de la lista es el de todo; el que se recuerda (`prodmem.prices`), el de uno, con su tamaño por supermercado (`prodmem.sizes`). Solo se compara lo comparable (`compare`): kilos con kilos y litros con litros. Sin ningún tamaño, se compara el precio, como antes. Del ticket, el tamaño sale del nombre; al peso, es lo que pesa.
- La foto, en la app de Android, va a la galería, álbum BrainHouse (`galeria` en `Puente.java`, apk V3.4; con una anterior, a Descargas).
- `late` significa dos cosas: en un pago, que ya venció (tiene `due`); en una tarea, que pasó sola a la Bandeja (`rollover`; no tiene `due` y la marca se queda al ponerle otro día). Mirar siempre `kind` antes. Confundirlas dejaba Avisos sin abrir hasta la V2.57. En Avisos, un aviso con datos raros sale sencillo (`corkItem`) y no tumba la pantalla.
- Leer tickets (V2.55, `23_v_food.js`): admite varias fotos o capturas del mismo ticket (`mergeTickets`: lo que se repite cuenta una vez). Se lee de dos formas, por renglones y por el sitio de cada palabra (`ticketRows`), y se queda la que cuadra con el total. Dia: «Total sin promociones» va antes de los productos, los nombres ocupan dos líneas y la lectura pierde la coma de los precios en gris («190 €»). Al terminar dice si cuadra. Mientras lee, el botón se bloquea y dice «Leyendo…» (V3.5). Para probarlo de verdad, el mismo motor está en npm (`tesseract.js` y `@tesseract.js-data/spa`).
- «¿Sacar del Radar?» (V2.52): «Todavía no» lo deja a la vista; «Revisar mañana» lo quita solo por hoy (`restOn`). En los dos casos, al día siguiente pregunta otra vez.

- «Hecho» en Avisos (V2.67, `doneBtn`, `29_v_board.js`): avisos sueltos, tareas, pasos, citas y planes, recogida de medicación, pagos (todos) y la gente. Eventos, calendario, exámenes y lo compartido no. Un aviso hecho queda `done` y `radarOff`; si se le cambia el día, vuelve.

## Ejercicio (V2.64 y V2.65, `30_extra.js`)
- Colección `sky`: un apunte por actividad. La primera del día es `ex-<fecha>` y las demás `ex-<fecha>-<algo>`. Los días se cuentan una vez (`exDays`).
- En dibujos: manta de retales (clásica), sandalias sobre la isla (griega), plantas (jardín), estrellas y planetas (espacial).
- Con el fondo Vidrieras (V2.76, `30b_vidriera.js`, `m_vidriera`), vidrios en vez de retales: el mes es una ventana que crece de abajo arriba y el año, un rosetón con un pétalo por mes que crece desde el sol. Azules, moderado; rojos y naranjas, intenso. Lo demás es vidrio claro con ramitas: nunca un hueco vacío. Si hay más de lo que cabe (`CAP`), los vidrios encogen: todas cuentan. Lo pinta un lienzo al montar la pantalla (`mount`) y encima va un SVG invisible con lo que se toca.
- El color dice siempre la intensidad (`EXCOL`) y el tamaño el tiempo; la actividad, solo al tocar (sin iconos encima: recargaría). La espacial sigue con forma = intensidad y color = tiempo.
- El año es una sola imagen con todo mezclado; al tocar, mes, actividad y tiempo (`ex.info`).
- Idea para más adelante: tarros de luciérnagas.

## Páginas vigiladas (V2.65, Estudio, `21b_vigia.js`)
- Colección `vigias` (nombre, dirección, lo ya visto). Las direcciones las pega cada persona: no van en el código.
- El servidor (`/api/watch`) lee la página y devuelve documentos y novedades; no guarda nada. Solo https y dominios oficiales (`WATCH_HOSTS`).
- Se mira una vez al día al abrir la app (o con «Revisar ahora»). La primera vez solo toma nota.
- Algo nuevo: tarea «OPOS · nombre» esencial, importante y urgente, en Radar (`opos`). No se va a la Bandeja: sigue en Hoy hasta marcarla.

## Estudio: reglados y oposiciones (V2.66, `21c_opos.js`)
- `settings.study` = `{reg, opo}` (se pueden los dos; Ajustes › Módulos). Sin elegir: reglados, y oposiciones si ya hay páginas vigiladas.
- Cada oposición es una `subjects` con `opo: true`: así tiene horario, repasos, simulacros, cuenta atrás y avisos. Un tema puede estar en varias (`topics.opos`; `part`, las que solo en parte). Los temas de una asignatura salen de `topicsOf`, nunca de `subjectId` a secas.
- Con 5 oposiciones: TRONCAL en 4 o 5, COINCIDENTE ALTO en 3, COINCIDENTE en 2 (`tier`). Orden: cuántas lo tienen y peso. El peso es de cada tema y lo pone quien oposita.
- Cruce: al pegar un temario se proponen parecidos (`likeness`: leyes citadas y palabras) y se confirman. En el editor se pueden juntar dos temas. Excel con columna «Oposiciones» (y «En parte»). Con «Estudiado» (sí o fecha) se marcan y se programan sus repasos; vacía no desmarca.

- Repasos (V2.68, `spreadReviews`): como mucho `settings.reviewsDay` al día (2 de serie; 0 sin límite). Temario de oposiciones en desplegables por grupo (`opoOpen`, local).

## Mi semana (V2.69, `21d_semana.js`)
- `settings.studyOrg`: `junto` (de serie: semana, repasos y simulacros comunes) u `opo` (como antes, por oposición). Ajustes de Estudio.
- `huecos`: `date`, `start`, `min`, `kind` (`estudio`, `repaso`, `test`, `simulacro`, `ofimatica`, `supuesto`), `opo`, `pick`, `log` (lo hecho, con lo de antes para poder reabrir), `done`.
- Lo que queda no se guarda: `plan` lo calcula en orden, así lo no marcado pasa solo al siguiente hueco. No mostrarlo nunca como fallo.
- Pasos por tema: `settings.studySteps` (nombre y minutos; de serie leer 45, subrayar 30, resumir 45, flashcards 20, test 20). En cada tema, `hechos` y `pasoMin`. Al completar todos queda estudiado y programa repasos; cada `simEvery` temas (5), un simulacro.
- La pantalla es a semana vista (V2.69.1): de hoy al mismo día de la semana siguiente, los dos incluidos, con todos los días aunque estén vacíos. No es de lunes a domingo.
- Salen en Hoy como tarjeta (no también en la lista) y en la Agenda. Avisos apagados de serie (`studyNotify`).

## Herramientas
- `node tools/local.mjs`: la app como en internet, sin salir de este ordenador. GitHub en `http://localhost:8797/app-tdah/` (solo sirve lo que se subiría) y Cloudflare en `http://localhost:8798/`, con base de datos en memoria. `http://127.0.0.1:8798/` guarda los datos aparte: otra persona. Ayudas en `tools/prueba_compartir.js`.
- `node tools/probar_datos.mjs` (mudanza, copias, cambios de versión) y `node tools/probar_worker.mjs` (el servidor; con `"servidor TDAH.txt"`, el paso desde el anterior). `publicar.mjs` pasa las dos.
- `http://localhost:8797/app-tdah/tools/revisar.html?r=hoy,agenda&s=0.49`: varias pantallas a la vez a tamaño de móvil. En su consola, `await comprobar('jardin', null, { gardenLight: 'dia' })` repasa todas: errores, desbordes, contraste y zona táctil (en la espacial, los rótulos del cinturón salen como falso positivo).
- El navegador integrado no guarda caché ni admite receptores de avisos: para eso, Edge con `--headless=new`.
- Acuarelas y rocas: `http://localhost:8797/app-tdah/tools/acuarela/index.html` (`pintarTodo()`; las rocas salen ahora de `tools/espacio`) → `src/img/*.webp`. Llevan la transparencia simplificada (pasos de 12 a 17): si se vuelven a pintar, hay que repetirlo, o pesan el doble.

## Pendiente
- **Antes de hacerla pública, venderla o subirla a una tienda**: si la persona lo plantea, recordarle esta lista (lo pidió el 2-ene-2027; por ahora es de uso personal).
  - TMDB: la clave es para uso personal. Para ganar dinero con la app hace falta un acuerdo por escrito con ellos: pedir la licencia antes.
  - RAWG: gratis para uso personal, hasta 20.000 búsquedas al mes. Mirar sus planes y condiciones de ese momento. Lo mismo con JustWatch (dónde ver cada cosa).
  - Open Library no quiere ser la base de un servicio comercial con mucho tráfico.
  - Portadas y carteles: esas bases no son dueñas de las imágenes. Tampoco se pueden repartir los carteles copiados desde un enlace (V3.6), ni leer páginas ajenas sin mirar sus condiciones. Consultarlo con un profesional.
  - Cerrar el repositorio. Sin un plan de pago de GitHub, al ponerlo privado se despublica la web (y caen la app, la puesta al día de la apk y la dirección de siempre). Primero el plan; después, cerrarlo.
  - Google Play pone condiciones al permiso de batería (`REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`) y al de alarmas exactas: mirar las normas de ese momento.
- No se añaden más temáticas: la Griega es la última.
- Fotos en las notas: cuando haya un servidor mejor (GitHub guarda la app, no lo que escribe cada persona).
- Ideas sin decidir: abrir la app sin internet, e instalarla con su icono (ahora hay archivos sueltos donde ponerlo).
- Gamificación, cerrada por ahora.
- Sin probar: móvil de verdad, avisos reales, sincronización con el servidor real y una búsqueda de verdad en TMDB y RAWG (desde aquí no se llega: la prueba la persona en Ocio). La web y el servidor, comprobados en sus direcciones reales el 27-dic-2026 (solo mirando).
