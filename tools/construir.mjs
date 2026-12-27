// Junta src/ en un solo HTML: node tools/construir.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import vm from 'node:vm';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), src = path.join(root, 'src');
const read = (d) => fs.readdirSync(path.join(src, d)).sort().map((f) => fs.readFileSync(path.join(src, d, f), 'utf8')).join('');
// Las acuarelas de src/img/ van dentro del CSS: url(img/nombre.webp)
const css = read('css').replace(/url\(img\/([a-z_]+)\.webp\)/g, (_, n) => `url(data:image/webp;base64,${fs.readFileSync(path.join(src, 'img', `${n}.webp`)).toString('base64')})`), js = read('js'), v = fs.readFileSync(path.join(src, 'version.txt'), 'utf8').trim();
new vm.Script(js, { filename: 'app.js' }); // comprueba la sintaxis
const html = fs.readFileSync(path.join(src, 'plantilla.html'), 'utf8').replace('/*__CSS__*/\n', () => css).replace('/*__JS__*/\n', () => js).replaceAll('__VERSION__', v);
const out = process.argv[2] || path.join(root, 'App-TDAH.html');
const bytes = Buffer.byteLength(html);
fs.writeFileSync(out, html); console.log(`${path.basename(out)} · V${v} · ${(bytes / 1e6).toFixed(2)} MB`);
// La web está en Cloudflare: su base de datos (D1) no admite piezas de más de 2.000.000 bytes
if (bytes > 1.95e6) console.log('OJO: pasa de 1,95 MB y puede que la web no lo admita. Aligerar src/img.');
