# BrainHouse

Un segundo cerebro para el día a día, pensado sobre todo para personas con TDAH: claro, directo y siempre en positivo. Tareas, agenda, avisos, casa, comida, dinero, estudio, notas en cuadernos y cosas compartidas con tu gente, con cuatro aspectos para elegir (clásico, griego, espacial y jardín).

**Abrir la app:** https://srtapozo.github.io/app-tdah/

Lo que apunta cada persona se guarda en su dispositivo. Solo sale de ahí si decide sincronizar, compartir algo o recibir avisos con la app cerrada. En este repositorio no hay datos de nadie: solo el código.

## Pasársela a alguien para que la pruebe

- **En el móvil, el enlace de arriba.** Es lo único que funciona en un iPhone, y siempre tiene la última versión.
- **En un solo archivo:** `node tools/archivo.mjs` deja la app entera en `para probar/BrainHouse-V….html`. Se abre con doble clic en un ordenador o con Chrome en un Android.
- **Lo que hay en este repositorio** es la misma app en piezas: `index.html` no funciona sin la carpeta `web/` a su lado. Para abrirla en un ordenador sin nada más: Code › Download ZIP, descomprimir y abrir `index.html`.

## Cómo está organizado

| Carpeta | Qué es |
|---|---|
| `src/` | Lo que se edita: `js/` y `css/` por módulos, `img/`, la plantilla y `version.txt` |
| `index.html`, `web/`, `sw.js` | La web publicada. La genera `tools/construir.mjs`: no se edita a mano |
| `servidor/worker.txt` | El servidor (Cloudflare): sincronizar, compartir y avisos |
| `tools/` | Construir, probar y publicar |

## Cómo se publica

Todo lo que llega a la rama `main` sale en la web en uno o dos minutos (GitHub Pages). Cada versión lleva su etiqueta (`v2.48.1.0`…), así que siempre se puede volver a cualquiera de las anteriores.

```
node tools/construir.mjs          junta src/ en la web
node tools/local.mjs              la abre en este ordenador, como en internet
node tools/archivo.mjs            la deja en un solo archivo, probado, para pasársela a alguien
node tools/publicar.mjs "Qué cambia"   construye, prueba, sube y comprueba que se ve
node tools/publicar.mjs --estado  dice si está todo al día
```

Hace falta Git y Node 24; nada más que instalar.

## Seguir trabajando en ella con Claude

1. Pide a quien lleva la cuenta `srtapozo` que te invite al repositorio (Settings › Collaborators) y acepta la invitación. Sin ella puedes descargar la app y probarla, pero no publicar.
2. En Claude Code, escribe: «Descarga https://github.com/srtapozo/app-tdah en una carpeta nueva, lee entero su CLAUDE.md y dime en qué punto está, sin cambiar nada todavía».
3. A partir de ahí, abre siempre esa carpeta. Las normas, las decisiones tomadas y lo pendiente están en [CLAUDE.md](CLAUDE.md).

## Créditos

- Letra manuscrita: [Caveat](https://github.com/googlefonts/caveat), licencia SIL OFL 1.1.
- Parte de los iconos de línea: [Feather](https://github.com/feathericons/feather) (MIT) y [Lucide](https://github.com/lucide-icons/lucide) (ISC).
