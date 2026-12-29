#!/usr/bin/env node
/**
 * optimizar-imagenes.mjs — crea versiones livianas en WebP de img/productos: img/thumbs (480 px, tarjetas) e img/medio (800 px, ficha y banners).
 * Requiere Node 18+ y sharp:   npm i sharp
 *   node scripts/optimizar-imagenes.mjs              solo procesa las fotos nuevas o modificadas
 *   node scripts/optimizar-imagenes.mjs --forzar     rehace todas
 * Si falta una versión liviana, el sitio muestra la foto original: nunca se rompe.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

let sharp;
try { sharp = (await import('sharp')).default; } catch { console.error('Falta sharp. Instalalo una vez con:  npm i sharp'); process.exit(1); }
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ORIGEN = path.join(RAIZ, 'img', 'productos');
const forzar = process.argv.includes('--forzar');
const TAMANOS = [['thumbs', 480, 78], ['medio', 800, 76]];   // carpeta, ancho en px, calidad
const listar = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? listar(path.join(d, e.name)) : [path.join(d, e.name)]);
const mb = n => (n / 1e6).toFixed(1) + ' MB';

for (const [dir, ancho, calidad] of TAMANOS) {
  let hechas = 0, saltadas = 0, antes = 0, despues = 0; const fallos = [];
  for (const f of listar(ORIGEN)) {
    if (!/\.(jpe?g|png|gif|webp)$/i.test(f)) continue;
    const rel = path.relative(ORIGEN, f).replace(/\.[^.]+$/, '.webp'), out = path.join(RAIZ, 'img', dir, rel);
    if (!forzar && fs.existsSync(out) && fs.statSync(out).mtimeMs >= fs.statSync(f).mtimeMs) { saltadas++; continue; }
    try {
      fs.mkdirSync(path.dirname(out), { recursive: true });
      await sharp(f, { animated: false }).rotate().resize({ width: ancho, withoutEnlargement: true }).webp({ quality: calidad }).toFile(out);   // GIF: primer cuadro
      hechas++; antes += fs.statSync(f).size; despues += fs.statSync(out).size;
    } catch { fallos.push(rel); }
  }
  console.log(`img/${dir} (${ancho} px): creadas ${hechas} (ya estaban ${saltadas}) · originales ${mb(antes)} → ${mb(despues)}${fallos.length ? ` · no se pudieron procesar ${fallos.length}: ${fallos.slice(0, 4).join(', ')}` : ''}`);
}
