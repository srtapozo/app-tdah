// Construye la app a partir de src/: node tools/construir.mjs
//   index.html, web/ y sw.js   lo que publica GitHub: código, estilos, letra e imágenes por separado
//   App-TDAH.html              la misma app en un solo archivo, para abrirla con doble clic (no se sube)
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), src = path.join(root, 'src'), web = path.join(root, 'web');
const bytes = (f) => fs.readFileSync(path.join(src, f)), text = (f) => bytes(f).toString('utf8');
const all = (dir) => fs.readdirSync(path.join(src, dir)).filter((f) => /^\d\w*\.(css|js)$/.test(f)).sort().map((f) => text(`${dir}/${f}`)).join('');
const version = text('version.txt').trim(), server = text('servidor.txt').trim(), address = text('web.txt').trim();
const fill = (s) => s.replaceAll('__VERSION__', version).replaceAll('__SERVER__', server).replaceAll('__WEB__', address);
const page = fill(text('plantilla.html')), css = all('css'), js = fill(all('js')), sw = fill(text('sw.js'));
for (const [name, code] of [['app.js', js], ['sw.js', sw]]) new vm.Script(code, { filename: name }); // comprueba la sintaxis
const swap = (s, a, b) => { if (s.split(a).length !== 2) throw new Error(`No encuentro ${a} en la plantilla`); return s.replace(a, () => b); };

// Imágenes y letra que nombra el CSS: url(img/nombre.webp) y url(letra.woff2)
const PIECE = /url\(((?:img\/)?[a-z_]+\.(webp|woff2))\)/g, MIME = { webp: 'image/webp', woff2: 'font/woff2' };

// 1) La web. La huella (?v=) solo cambia si cambia el archivo: el móvil descarga únicamente lo nuevo
fs.rmSync(web, { recursive: true, force: true });
const put = (f, body) => { const to = path.join(web, f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, body); return `${f}?v=${createHash('sha256').update(body).digest('hex').slice(0, 10)}`; };
const cssUrl = put('app.css', css.replace(PIECE, (_, f) => `url(${put(f, bytes(f))})`)), jsUrl = put('app.js', js);
const oops = `document.querySelector('.loading').textContent=location.protocol==='file:'?'Este archivo es solo una parte de la app: necesita la carpeta «web» a su lado. Entera en un archivo es App-TDAH.html, y en internet está en ${address}':'No he podido abrir la app. Mira la conexión y vuelve a cargar la página. Tus cosas siguen guardadas en este móvil.'`;
fs.writeFileSync(path.join(root, 'index.html'), swap(swap(page, '<style>\n/*__CSS__*/\n</style>', `<link rel="stylesheet" href="web/${cssUrl}">`), '<script>\n/*__JS__*/\n</script>', `<script src="web/${jsUrl}" onerror="${oops}"></script>`));
fs.writeFileSync(path.join(root, 'sw.js'), sw);

// 2) Un solo archivo
const one = swap(swap(page, '/*__CSS__*/\n', css.replace(PIECE, (_, f, ext) => `url(data:${MIME[ext]};base64,${bytes(f).toString('base64')})`)), '/*__JS__*/\n', js);
fs.writeFileSync(path.join(root, 'App-TDAH.html'), one);
console.log(`V${version} · web: ${fs.readdirSync(web, { recursive: true }).filter((f) => /\./.test(f)).length + 2} archivos · en uno solo: ${(Buffer.byteLength(one) / 1e6).toFixed(2)} MB`);
