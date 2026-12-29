#!/usr/bin/env node
/**
 * generar-paginas.mjs — una página estática por producto y por categoría + sitemap.xml + robots.txt.
 * Sirven para que Google indexe el catálogo y para que al compartir un producto por WhatsApp se vea su foto, nombre y precio.
 * Las páginas abren el mismo sitio (misma tienda, mismo carrito): solo cambia el <head> y llevan el contenido ya escrito.
 *   node scripts/generar-paginas.mjs --url https://tudominio.com.ar      (o completá "url" en TIENDA, dentro de data/catalogo.js)
 * Volvé a correrlo cada vez que cambies el catálogo, y subí p/, c/, sitemap.xml y robots.txt junto con el resto.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const args = process.argv.slice(2), i = args.indexOf('--url');
const ctx = vm.createContext({ window: {} });
vm.runInContext(leer('data/catalogo.js') + '\nthis.D = { TIENDA, CATEGORIAS, PRODUCTOS };', ctx);
if (fs.existsSync(path.join(RAIZ, 'data/specs.js'))) vm.runInContext(leer('data/specs.js'), ctx);
const { TIENDA, CATEGORIAS, PRODUCTOS } = ctx.D, SPECS = ctx.window.SPECS || {};
const SITIO = String((i >= 0 && args[i + 1]) || TIENDA.url || '').replace(/\/$/, '');
if (!/^https?:\/\//.test(SITIO)) { console.error('Falta la dirección del sitio. Corré:  node scripts/generar-paginas.mjs --url https://tudominio.com.ar'); process.exit(1); }

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const recorte = (s, n) => s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…';
const plata = n => '$ ' + n.toLocaleString('es-AR');
const abs = r => r ? `${SITIO}/${encodeURI(r)}` : '';
const plantilla = leer('index.html');
for (const marca of ['<meta charset="UTF-8">', '<main id="app" tabindex="-1"></main>']) if (!plantilla.includes(marca)) { console.error(`index.html no tiene: ${marca}`); process.exit(1); }

function pagina({ ruta, titulo, desc, hash, imagen, tipo, jsonld, cuerpo }) {
  const og = [['og:type', tipo], ['og:site_name', TIENDA.nombre], ['og:title', titulo], ['og:description', desc], ['og:url', `${SITIO}/${ruta}`], ['og:locale', 'es_AR'], ...(imagen ? [['og:image', abs(imagen)]] : [])]
    .map(([k, v]) => `<meta property="${k}" content="${esc(v)}">`).join('\n  ');
  const extra = `<link rel="canonical" href="${SITIO}/${ruta}">\n  ${og}\n  <meta name="twitter:card" content="${imagen ? 'summary_large_image' : 'summary'}">\n  <script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>\n  <script>if(!location.hash)history.replaceState(null,'',location.pathname+'${hash}')</script>`;
  return plantilla
    .replace(/^\s*<meta property="og:[^>]*>\n/gm, '').replace(/^\s*<link rel="canonical"[^>]*>\n/gm, '')
    .replace('<meta charset="UTF-8">', '<meta charset="UTF-8">\n  <base href="../">')
    .replace(/<title>.*?<\/title>/s, `<title>${esc(titulo)}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(desc)}">`)
    .replace('</head>', `  ${extra}\n</head>`)
    .replace('<main id="app" tabindex="-1"></main>', `<main id="app" tabindex="-1">${cuerpo}</main>`);
}

const productos = PRODUCTOS.map(p => ({ ...p, sku: String(p.sku).trim(), catSlug: slug(p.categoria) }));
for (const dir of ['p', 'c']) { fs.rmSync(path.join(RAIZ, dir), { recursive: true, force: true }); fs.mkdirSync(path.join(RAIZ, dir)); }
const urls = [`${SITIO}/`];

for (const p of productos) {
  const sp = SPECS[p.sku] || {}, ruta = `p/${encodeURIComponent(p.sku)}.html`;
  const datos = ['Composición', 'Espesor', 'Medidas'].map(k => sp[k] && `${k}: ${sp[k]}`).filter(Boolean).join('. ');
  const desc = recorte(`${p.nombre}. ${p.categoria}${p.subcategoria ? ' › ' + p.subcategoria : ''}. SKU ${p.sku}.${false ? ' ' + plata(p.precio) + '.' : ''} ${datos}`.trim(), 158);
  const stock = p.stock === false ? (p.preventa ? 'https://schema.org/PreOrder' : 'https://schema.org/OutOfStock') : 'https://schema.org/InStock';
  const jsonld = { '@context': 'https://schema.org', '@type': 'Product', name: p.nombre, sku: p.sku, ...(p.imagen ? { image: [abs(p.imagen)] } : {}), description: desc, category: p.categoria,
    ...(false ? { offers: { '@type': 'Offer', priceCurrency: 'ARS', price: p.precio, availability: stock, url: `${SITIO}/${ruta}` } } : {}) };
  const filas = Object.entries(sp).slice(0, 12).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('');
  const cuerpo = `<div class="contenedor"><h1 class="titulo">${esc(p.nombre)}</h1><p>${esc(p.categoria)} · SKU ${esc(p.sku)}</p>${false ? `<p><strong>${plata(p.precio)}</strong></p>` : ''}${filas ? `<table class="specs">${filas}</table>` : ''}</div>`;
  fs.writeFileSync(path.join(RAIZ, ruta.replace(/%2F/gi, '_')), pagina({ ruta, titulo: `${p.nombre} | ${TIENDA.nombre}`, desc, hash: `#/producto/${encodeURIComponent(p.sku)}`, imagen: p.imagen, tipo: 'product', jsonld, cuerpo }));
  urls.push(`${SITIO}/${ruta}`);
}
let nc = 0;
for (const c of CATEGORIAS) {
  const lista = productos.filter(p => p.catSlug === slug(c.nombre)); if (!lista.length) continue;
  const ruta = `c/${slug(c.nombre)}.html`, desc = recorte(`${c.nombre}: ${lista.length} productos. ${lista.slice(0, 4).map(p => p.nombre).join(', ')}…`, 158);
  const jsonld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: c.nombre, url: `${SITIO}/${ruta}` };
  const cuerpo = `<div class="contenedor"><h1 class="titulo">${esc(c.nombre)}</h1><ul>${lista.map(p => `<li><a href="p/${encodeURIComponent(p.sku)}.html">${esc(p.nombre)}</a></li>`).join('')}</ul></div>`;
  fs.writeFileSync(path.join(RAIZ, ruta), pagina({ ruta, titulo: `${c.nombre} | ${TIENDA.nombre}`, desc, hash: `#/categoria/${slug(c.nombre)}`, imagen: lista.find(p => p.imagen)?.imagen, tipo: 'website', jsonld, cuerpo }));
  urls.push(`${SITIO}/${ruta}`); nc++;
}
const hoy = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(RAIZ, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${esc(u)}</loc><lastmod>${hoy}</lastmod></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(RAIZ, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITIO}/sitemap.xml\n`);
console.log(`Listo: ${productos.length} páginas de producto (p/), ${nc} de categoría (c/), sitemap.xml y robots.txt para ${SITIO}`);
