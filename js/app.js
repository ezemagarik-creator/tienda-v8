/* app.js — shell: datos normalizados, router por hash, menús y footer.
   Cada paso nuevo suma sus vistas en su propio archivo: Tienda.vistas.nombre = fn(ruta). */
(() => {
  const $  = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const esc  = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dec  = s => { try { return decodeURIComponent(s); } catch { return s; } };
  const ico  = (n, cls = '') => `<svg class="ico ${cls}" aria-hidden="true"><use href="#i-${n}"/></svg>`;

  /* ---- datos normalizados ---- */
  const cats = CATEGORIAS.map(c => ({ nombre: c.nombre, mas: !!c.mas, slug: slug(c.nombre), sub: (c.sub || []).map(n => ({ nombre: n, slug: slug(n) })) }));
  const vistos = new Map();   // un SKU repetido nunca puede abrir otro producto: se renombra (-2, -3…) y se avisa en consola
  const productos = PRODUCTOS.map(p => {
    let sku = String(p.sku).trim(); const n = (vistos.get(sku) || 0) + 1; vistos.set(sku, n);
    if (n > 1) { console.warn('SKU repetido en catalogo.js:', sku); sku += '-' + n; }
    return { ...p, sku, catSlug: slug(p.categoria), subSlug: p.subcategoria ? slug(p.subcategoria) : '' };
  });
  productos.forEach(p => { if (!cats.some(c => c.slug === p.catSlug)) console.warn('Categoría desconocida en', p.sku, '→', p.categoria); });
  cats.forEach(c => { c.sub = c.sub.filter(s => productos.some(p => p.catSlug === c.slug && p.subSlug === s.slug)); });   // sin productos no se muestra

  /* miniatura WebP de una foto de producto (img/productos/x.jpg → img/thumbs/x.webp); si no existe, cae a la original */
  const variante = (s, dir) => s && s.startsWith('img/productos/') ? s.replace(/^img\/productos\//, `img/${dir}/`).replace(/\.[a-z0-9]+$/i, '.webp') : s || '';
  const mini = s => variante(s, 'thumbs'), medio = s => variante(s, 'medio');   // 480 px (tarjetas) y 800 px (ficha y banners)
  window.imgErr = i => { if (i.dataset.o && !i.dataset.f) { i.dataset.f = 1; i.src = i.dataset.o; } else i.classList.add('sin-img'); };
  const thumb = (p, extra = '') => `<img src="${esc(mini(p.imagen))}" data-o="${esc(p.imagen || '')}" alt="" ${extra} onerror="imgErr(this)">`;

  /* ---- vistas (stubs; se completan por paso) ---- */
  const migas = (...t) => `<nav class="migas" aria-label="Ruta"><a href="#/">Inicio</a>${t.map(x => ` / ${x}`).join('')}</nav>`;
  const vistas = {
    noEncontrado: () => ({ titulo: 'No encontrado', html: `<div class="contenedor">${migas()}<h1 class="titulo">No encontramos esa página</h1><p><a class="btn btn-sand" href="#/">Volver al inicio</a></p></div>` }),
  };

  /* ---- router: #/  #/categoria/:slug?sub=..  #/producto/:sku  #/carrito ---- */
  const app = $('#app');
  let primera = true, ultima = '';
  const parse = () => {
    const [ruta, qs = ''] = (location.hash.slice(1) || '/').split('?');
    const [, name = '', arg = ''] = ruta.split('/');
    return { name: name || 'home', arg: dec(arg), query: new URLSearchParams(qs) };
  };
  function marcarNav({ name, arg }) {
    const p = name === 'producto' && productos.find(x => x.sku === arg);
    const actual = name === 'home' ? 'home' : name === 'categoria' ? arg : p ? p.catSlug : '';
    $$('[data-nav]').forEach(a => a.dataset.nav === actual ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  }
  function render() {
    const r = parse();
    const v = (Object.hasOwn(vistas, r.name) ? vistas[r.name] : vistas.noEncontrado)(r);
    app.innerHTML = v.html;
    document.title = `${v.titulo} — ${TIENDA.nombre}`;
    marcarNav(r);
    cerrarMenu(); cerrarBuscador();
    const ruta = r.name + '/' + r.arg;   // si solo cambian filtros/orden/página no saltamos al tope
    if (ruta !== ultima) { window.scrollTo(0, 0); if (!primera) app.focus({ preventScroll: true }); }
    ultima = ruta; primera = false;
  }

  /* ---- navegación (desktop + móvil, generada desde CATEGORIAS) ---- */
  const principales = cats.filter(c => !c.mas), mas = cats.filter(c => c.mas);
  const subLinks = c => c.sub.map(s => `<li><a href="#/categoria/${c.slug}?sub=${s.slug}">${esc(s.nombre)}</a></li>`).join('');
  const item = c => `<li><a href="#/categoria/${c.slug}" data-nav="${c.slug}">${esc(c.nombre)}</a></li>`;
  const navD = c => c.sub.length
    ? `<li class="tiene-sub"><a href="#/categoria/${c.slug}" data-nav="${c.slug}">${esc(c.nombre)}${ico('chev-d', 'chev')}</a><ul class="dropdown">${subLinks(c)}</ul></li>`
    : item(c);
  const navM = c => c.sub.length
    ? `<li><details><summary>${esc(c.nombre)}${ico('chev-r', 'chev')}</summary><ul><li><a href="#/categoria/${c.slug}" data-nav="${c.slug}">Ver todo</a></li>${subLinks(c)}</ul></details></li>`
    : item(c);
  const itemMas = c => c.sub.length   // con subcategorías: submenú lateral
    ? `<li class="tiene-sub"><a href="#/categoria/${c.slug}" data-nav="${c.slug}">${esc(c.nombre)}${ico('chev-r', 'chev')}</a><ul class="dropdown">${subLinks(c)}</ul></li>`
    : item(c);
  const masD = mas.length ? `<li class="tiene-sub"><button type="button" class="nav-btn">Más categorías${ico('chev-d', 'chev')}</button><ul class="dropdown dropdown-mas">${mas.map(itemMas).join('')}</ul></li>` : '';
  const masM = mas.length ? `<li><details><summary>Más categorías${ico('chev-r', 'chev')}</summary><ul>${mas.map(navM).join('')}</ul></details></li>` : '';
  $('#nav-desktop').innerHTML = `<ul><li><a href="#/" data-nav="home">Inicio</a></li>${principales.map(navD).join('')}${masD}</ul>`;
  $('#menu-lista').innerHTML = `<ul><li><a href="#/" data-nav="home">Inicio</a></li>${principales.map(navM).join('')}${masM}</ul>`;
  $('#footer-cats').innerHTML = cats.map(c => `<li><a href="#/categoria/${c.slug}">${esc(c.nombre)}</a></li>`).join('');

  /* ---- datos de la tienda en el HTML ---- */
  const enlaces = {
    wa: `https://wa.me/${TIENDA.whatsapp}?text=${encodeURIComponent(TIENDA.saludo)}`,
    mail: `mailto:${TIENDA.email}`,
    ig: TIENDA.instagram,
    arrepentimiento: `mailto:${TIENDA.email}?subject=${encodeURIComponent('Botón de arrepentimiento')}`,
  };
  $$('[data-enlace]').forEach(a => { a.href = enlaces[a.dataset.enlace]; });
  $$('[data-tienda]').forEach(el => { el.textContent = TIENDA[el.dataset.tienda]; });
  $('#anio').textContent = new Date().getFullYear();

  /* ---- menú móvil ---- */
  const menu = $('#menu'), abrir = $('#menu-abrir');
  const enfocables = () => $$('a[href],button:not([disabled]),summary', menu).filter(e => e.offsetParent !== null);
  function abrirMenu() {
    menu.inert = false; menu.classList.add('abierto');
    abrir.setAttribute('aria-expanded', 'true');
    document.body.classList.add('sin-scroll');
    $('#menu-cerrar').focus();
  }
  function cerrarMenu(devolverFoco = false) {
    if (!menu.classList.contains('abierto')) return;
    menu.classList.remove('abierto'); menu.inert = true;
    abrir.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('sin-scroll');
    if (devolverFoco) abrir.focus();
  }
  abrir.addEventListener('click', abrirMenu);
  $('#menu-cerrar').addEventListener('click', () => cerrarMenu(true));
  menu.addEventListener('keydown', e => {
    if (e.key === 'Escape') return cerrarMenu(true);
    if (e.key !== 'Tab') return;
    const f = enfocables(), a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  });
  matchMedia('(min-width:1366px)').addEventListener('change', e => e.matches && cerrarMenu());

  /* ---- contador del carrito (el carrito se guarda en localStorage['carrito'] = [{sku, qty}]) ---- */
  function contador() {
    let n = 0;
    try { n = JSON.parse(localStorage.getItem('carrito') || '[]').reduce((t, i) => t + (i.qty || 0), 0); } catch { /* storage bloqueado */ }
    const el = $('#carrito-n'); el.textContent = n; el.hidden = !n;
  }
  addEventListener('carrito:cambio', contador);
  addEventListener('storage', contador);

  /* ---- buscador ---- */
  const bform = $('#buscador'), bbtn = $('#buscar-abrir'), bq = $('#buscar-q');
  function cerrarBuscador() { bform.hidden = true; bbtn.setAttribute('aria-expanded', 'false'); }
  bbtn.addEventListener('click', () => { const abrir = bform.hidden; bform.hidden = !abrir; bbtn.setAttribute('aria-expanded', String(abrir)); if (abrir) bq.focus(); });
  bform.addEventListener('submit', e => { e.preventDefault(); const q = bq.value.trim(); if (q) location.hash = '#/buscar?q=' + encodeURIComponent(q); });
  bform.addEventListener('keydown', e => { if (e.key === 'Escape') { cerrarBuscador(); bbtn.focus(); } });

  /* ---- arranque ---- */
  window.Tienda = { cats, productos, vistas, slug, esc, ico, migas, render, parse, mini, medio, thumb, wa: enlaces.wa };
  addEventListener('hashchange', render);
  document.addEventListener('DOMContentLoaded', () => { contador(); render(); });
})();
