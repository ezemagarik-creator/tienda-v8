#!/usr/bin/env node
/**
 * actualizar-precios.mjs — precios y stock desde una planilla (Excel → "CSV UTF-8").
 *   node scripts/actualizar-precios.mjs plantilla [--todos]     crea scripts/precios.csv con los productos sin precio
 *   node scripts/actualizar-precios.mjs aplicar [--margen 35] [--iva 21] [--redondeo 100]
 * Columnas de precios.csv (separador ; , o tab; solo "sku" es obligatoria):
 *   sku · costo (lo que te cobra el distribuidor) · precio (si ya lo tenés final, se usa tal cual) · margen (% propio de esa fila)
 *   stock (si / no / preventa; vacío = no cambia)
 * precio final = costo × (1 + margen/100) × (1 + iva/100), redondeado al múltiplo de --redondeo (por defecto 100).
 * Antes de escribir guarda una copia: data/catalogo.js.bak
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(RAIZ, 'data', 'catalogo.js'), CSV = path.join(RAIZ, 'scripts', 'precios.csv');
const args = process.argv.slice(2), modo = args[0], tiene = f => args.includes(f);
const valor = (f, d) => { const i = args.indexOf(f); return i >= 0 && args[i + 1] ? Number(String(args[i + 1]).replace(',', '.')) : d; };

const py = v => Array.isArray(v) ? '[' + v.map(py).join(', ') + ']' : v && typeof v === 'object' ? '{' + Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${py(x)}`).join(', ') + '}' : JSON.stringify(v);   // mismo formato que el resto del archivo
const num = v => {
  let s = String(v ?? '').replace(/[^\d.,-]/g, ''); if (!s) return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');   // 49.635 = cuarenta y nueve mil
  return parseFloat(s);
};
const partir = (linea, d) => { const o = []; let c = '', q = false; for (const ch of linea) { if (ch === '"') q = !q; else if (ch === d && !q) { o.push(c); c = ''; } else c += ch; } return [...o, c].map(x => x.trim()); };
const lineasDatos = src => src.split('\n').map((l, i) => ({ l, i })).filter(({ l }) => /^\s*\{.*"sku"/.test(l));
const leerProd = l => { try { return JSON.parse(l.trim().replace(/,$/, '')); } catch { return null; } };

const src = fs.readFileSync(DATA, 'utf8');

if (modo === 'plantilla') {
  const filas = lineasDatos(src).map(({ l }) => leerProd(l)).filter(p => p && (tiene('--todos') || !p.precio));
  const csv = ['sku;nombre;categoria;costo;margen;stock', ...filas.map(p => [p.sku, p.nombre, p.categoria, '', '', ''].map(x => String(x).replace(/;/g, ',')).join(';'))].join('\r\n');
  fs.writeFileSync(CSV, '\uFEFF' + csv + '\r\n');
  console.log(`Creé scripts/precios.csv con ${filas.length} productos${tiene('--todos') ? '' : ' sin precio'}. Completá "costo" (y "stock" si querés) y corré:  node scripts/actualizar-precios.mjs aplicar`);
} else if (modo === 'aplicar') {
  if (!fs.existsSync(CSV)) { console.error('No encuentro scripts/precios.csv. Generalo con:  node scripts/actualizar-precios.mjs plantilla'); process.exit(1); }
  const margenDef = valor('--margen', Number((src.match(/margen:\s*([\d.]+)/) || [])[1]) || 30), iva = valor('--iva', 0), red = valor('--redondeo', 100);
  const filas = fs.readFileSync(CSV, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter(x => x.trim());
  const d = [';', '\t', ','].find(c => filas[0].includes(c)) || ';', cab = partir(filas[0], d).map(x => x.toLowerCase());
  const col = n => cab.indexOf(n);
  if (col('sku') < 0) { console.error('La primera fila tiene que tener una columna "sku".'); process.exit(1); }
  const cambios = new Map(); let sinNumero = 0;
  for (const f of filas.slice(1)) {
    const c = partir(f, d), sku = c[col('sku')]; if (!sku) continue;
    const costo = num(c[col('costo')]), precioFinal = num(c[col('precio')]), m = num(c[col('margen')]);
    const o = {};
    if (precioFinal > 0) o.precio = Math.round(precioFinal);
    else if (costo > 0) o.precio = Math.round(costo * (1 + (m >= 0 ? m : margenDef) / 100) * (1 + iva / 100) / red) * red;
    else if (c[col('costo')] || c[col('precio')]) sinNumero++;
    const st = (c[col('stock')] || '').toLowerCase();
    if (/^(si|sí|true|1|hay|disponible)$/.test(st)) { o.stock = true; o.preventa = false; }
    else if (/^(no|0|false|sin stock)$/.test(st)) o.stock = false;
    else if (st === 'preventa') { o.stock = false; o.preventa = true; }
    if (Object.keys(o).length) cambios.set(sku.trim(), o);
  }
  const lineas = src.split('\n'); let hechos = 0, noLeidas = 0; const vistos = new Set();
  for (const { l, i } of lineasDatos(src)) {
    const p = leerProd(l); if (!p) { noLeidas++; continue; }
    const o = cambios.get(p.sku); if (!o) continue;
    lineas[i] = '  ' + py({ ...p, ...o }) + ','; hechos++; vistos.add(p.sku);
  }
  fs.copyFileSync(DATA, DATA + '.bak'); fs.writeFileSync(DATA, lineas.join('\n'));
  const noEstan = [...cambios.keys()].filter(s => !vistos.has(s)), sinPrecio = lineasDatos(lineas.join('\n')).filter(({ l }) => { const p = leerProd(l); return p && !p.precio; }).length;
  console.log(`Productos actualizados: ${hechos} (margen por defecto ${margenDef}%${iva ? ', IVA ' + iva + '%' : ''}, redondeo a ${red}). Copia de seguridad: data/catalogo.js.bak`);
  if (sinNumero) console.log(`Filas con un costo/precio que no pude leer: ${sinNumero}`);
  if (noEstan.length) console.log(`SKUs de la planilla que no están en el catálogo (${noEstan.length}): ${noEstan.slice(0, 8).join(', ')}${noEstan.length > 8 ? '…' : ''}`);
  if (noLeidas) console.log(`Líneas del catálogo que no pude leer y quedaron intactas: ${noLeidas}`);
  console.log(`Productos que siguen sin precio ("Consultar"): ${sinPrecio}`);
} else console.log('Uso:\n  node scripts/actualizar-precios.mjs plantilla [--todos]\n  node scripts/actualizar-precios.mjs aplicar [--margen 35] [--iva 21] [--redondeo 100]');
