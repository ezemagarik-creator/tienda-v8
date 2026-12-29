/* paginas.js — Home, detalle de producto, carrito (→ WhatsApp) y preventa. */
(() => {
  const { productos, cats, vistas, esc, ico, migas, tarjeta, listado, render, wa, mini, medio } = Tienda;
  const app = document.getElementById('app');
  const $ = s => app.querySelector(s);
  const moneda = n => '$ ' + n.toLocaleString('es-AR');
  const foto = (p, alt = '', f) => `<img src="${esc(f ? f(p.imagen || '') : p.imagen || '')}"${f ? ` data-o="${esc(p.imagen || '')}"` : ''} alt="${esc(alt)}" onerror="imgErr(this)">`;   // f = mini | medio (si falta, usa la original)
  const enlace = sku => TIENDA.url ? `${TIENDA.url.replace(/\/$/, '')}/p/${encodeURIComponent(sku)}.html` : location.href;   // link para compartir (página con vista previa en WhatsApp)
  const hogar = (...x) => `<div class="contenedor">${x.join('')}</div>`;

  const num = n => n.toLocaleString('es-AR', { maximumFractionDigits: 2 });
  const porCaja = sku => productos.find(x => x.sku === sku)?.m2 || 0;
  const cajas = n => `${n} caja${n === 1 ? '' : 's'}`;
  const resumen = () => {
    const c = $('#calc'); if (!c || c.hidden) return;
    const p = productos.find(x => x.sku === c.dataset.sku), q = Math.max(1, parseInt($('#cant').value, 10) || 1);
    $('#calc-res').textContent = `${cajas(q)} = ${num(q * porCaja(p.sku))} m²${p.precio ? ' · ' + Precios.ver(q * Precios.venta(p) * (p.off && q >= p.min ? 1 - p.off / 100 : 1), p.moneda) + ' + IVA' + (p.off && q >= p.min ? ` (con ${p.off}% OFF)` : '') : ''}`;
  };
  const pintarCalc = sku => {
    const c = $('#calc'), m = porCaja(sku); if (!c || c.dataset.sku !== sku || !m) return;
    const p = productos.find(x => x.sku === sku); c.hidden = false;
    $('#unidad').textContent = `Caja de ${num(m)} m²`;
    resumen();
  };
  /* complementos sugeridos: categoría del piso → subcategorías de Accesorios */
  const COMPLEMENTOS = { 'pisos-flotantes': ['mantas-bajo-piso', 'zocalos', 'perfiles'] };
  const complementos = p => {
    const tono = x => x.filtros?.tono === p.filtros?.tono ? 0 : 1;
    const l = (COMPLEMENTOS[p.catSlug] || []).flatMap(s => productos.filter(x => x.catSlug === 'accesorios' && x.subSlug === s && x.stock !== false).sort((a, b) => tono(a) - tono(b)).slice(0, 2));
    return l.length ? `<h2 class="home-t">Completá tu piso</h2><div class="grilla complementos">${l.map(x => `<div class="extra">${tarjeta(x)}<button class="btn btn-sand" data-sumar="${esc(x.sku)}">Agregar</button></div>`).join('')}</div>` : '';
  };

  const similares = p => {
    const r = x => (x.stock === false ? 4 : 0) + (x.filtros?.tono === p.filtros?.tono ? 0 : 2) + (x.precio ? 0 : 1);
    const l = productos.filter(x => x !== p && x.catSlug === p.catSlug && x.subSlug === p.subSlug).sort((a, b) => r(a) - r(b)).slice(0, 4);
    return l.length ? `<h2 class="home-t">Productos similares</h2><div class="grilla">${l.map(tarjeta).join('')}</div>` : '';
  };

  /* fotos de la Home: FOTOS_HOME (opcional, en data/catalogo.js) o, si no, fotos de productos de la categoría */
  const fotosDe = c => {
    const propias = typeof FOTOS_HOME === 'undefined' ? null : FOTOS_HOME[c.nombre];
    if (propias?.length) return propias;
    const l = productos.filter(p => p.catSlug === c.slug && p.imagen);
    return [...new Set([...new Map(l.map(p => [p.subSlug, p.imagen])).values(), ...l.map(p => p.imagen)])].slice(0, 4);
  };
  const pase = (l, f) => `<span class="pase">${l.map((s, i) => `<img ${i ? 'data-src' : 'class="on" src'}="${esc(f ? f(s) : s)}"${f ? ` data-o="${esc(s)}"` : ''} alt="" onerror="${i && !f ? 'this.remove()' : 'imgErr(this)'}">`).join('')}</span>`;
  const quieto = matchMedia('(prefers-reduced-motion:reduce)');
  /* banners: sus fotos = imgs propias o, si no hay, la del banner + fotos de productos de la categoría enlazada */
  const fotosBanner = b => {
    if (b.imgs?.length) return b.imgs;
    const [, cat, sub] = String(b.href).match(/categoria\/([^?]+)(?:\?sub=([^&]+))?/) || [];
    const de = s => productos.filter(p => p.catSlug === cat && (!s || p.subSlug === s) && p.imagen).map(p => p.imagen);
    return [...new Set([b.img, ...(de(sub).length ? de(sub) : de()).slice(0, 3)])];
  };
  const siguiente = el => {
    const imgs = [...el.querySelectorAll('img')]; if (imgs.length < 2) return null;
    const i = imgs.findIndex(x => x.classList.contains('on')), n = imgs[(i + 1) % imgs.length];
    if (!n.getAttribute('src')) n.src = n.dataset.src;
    return { imgs, i, n, lista: n.complete && n.naturalWidth > 0 };
  };
  const deslizar = ({ imgs, i, n }) => {
    imgs.forEach(x => x.classList.remove('sale')); void n.offsetWidth;
    imgs[i]?.classList.replace('on', 'sale'); n.classList.add('on');
  };
  const frenado = () => document.hidden || quieto.matches;
  let turno = 0, par = 0, espera = 0;
  setInterval(() => {   // categorías: de a un recuadro
    const todos = app.querySelectorAll('.cat-tile .pase'); if (!todos.length || frenado()) return;
    turno = (turno + 1) % todos.length;
    const el = todos[turno]; if (el.parentElement.matches(':hover')) return;
    const s = siguiente(el); if (s?.lista) deslizar(s);
  }, 700);
  setInterval(() => {   // banners: de a pares en diagonal (1 y 4, después 2 y 3)
    const todos = app.querySelectorAll('.banner .pase'); if (!todos.length || frenado() || ++espera < 4) return;
    const dupla = [[0, 3], [1, 2]][par].map(i => todos[i]).filter(Boolean);
    if (dupla.some(el => el.parentElement.matches(':hover'))) return;
    const s = dupla.map(siguiente).filter(Boolean);
    if (s.some(x => !x.lista)) return;   // espera a que carguen las dos para moverlas juntas
    s.forEach(deslizar); par = 1 - par; espera = 0;
  }, 1000);

  /* compartir: copia el link y avisa */
  const toast = document.body.appendChild(document.createElement('div'));
  toast.className = 'toast'; toast.setAttribute('role', 'status');
  let ocultar;
  const notificar = (texto, mal) => {
    clearTimeout(ocultar); toast.textContent = texto;
    toast.classList.toggle('mal', !!mal); toast.classList.add('ver');
    ocultar = setTimeout(() => toast.classList.remove('ver'), 2800);
  };
  const copiar = async texto => {
    try { await navigator.clipboard.writeText(texto); return true; } catch {   // sin https no hay clipboard
      const a = document.createElement('textarea'); a.value = texto; a.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return ok;
    }
  };

  /* datos del cliente para el pedido */
  const cliente = (() => { try { return JSON.parse(localStorage.getItem('datos') || '{}'); } catch { return {}; } })();
  let pedido = '', codigoPedido;
  const codigo = () => (codigoPedido ||= Date.now().toString(36).slice(-4).toUpperCase());   // para que ustedes y el cliente se refieran al mismo pedido
  const completo = () => `${pedido}\n\nNombre: ${cliente.nombre || ''}\nLocalidad: ${cliente.localidad || ''}\nEntrega: ${cliente.entrega || ''}`;
  const formulario = () => `<div class="datos"><label>Nombre<input data-dato="nombre" autocomplete="name" value="${esc(cliente.nombre || '')}"></label>
    <label>Localidad<input data-dato="localidad" autocomplete="address-level2" value="${esc(cliente.localidad || '')}"></label>
    <label>Entrega<select data-dato="entrega"><option value="">Elegí una opción</option>${['Retiro en el local', 'Necesito envío'].map(o => `<option${cliente.entrega === o ? ' selected' : ''}>${o}</option>`).join('')}</select></label></div>
    <p id="falta" role="alert"></p>`;

  /* carrito: localStorage['carrito'] = [{ sku, qty }] */
  const leer = () => { try { return JSON.parse(localStorage.getItem('carrito') || '[]'); } catch { return []; } };
  const guardar = l => { try { localStorage.setItem('carrito', JSON.stringify(l.map(i => ({ ...i, qty: Math.min(i.qty, productos.find(x => x.sku === i.sku)?.max || i.qty) })))); } catch { /* sin storage */ } dispatchEvent(new Event('carrito:cambio')); };

  /* especificaciones completas: data/specs.js se descarga recién al abrir un producto (no pesa en el resto del sitio) */
  let carga;
  const cargarSpecs = () => window.SPECS ? Promise.resolve() : (carga ||= new Promise(ok => { const s = document.createElement('script'); s.src = 'data/specs.js?v=8'; s.onload = s.onerror = ok; document.head.appendChild(s); }));
  const pintarSpecs = sku => {
    const el = $('#specs'); if (!el || el.dataset.sku !== sku) return;
    const s = window.SPECS?.[sku], det = el.closest('.detalles');
    if (!s) return det.remove();   // sin especificaciones: la sección no se muestra
    det.hidden = false; el.innerHTML = `<table class="specs">${Object.entries(s).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>`;
  };

  vistas.home = () => {
    const banners = typeof BANNERS === 'undefined' ? [] : BANNERS;   // si falta BANNERS en catalogo.js, la Home igual funciona
    const conPrecio = productos.filter(p => p.precio && p.stock !== false);
    const lista = [...new Set([...productos.filter(p => p.destacado), ...cats.map(c => conPrecio.find(p => p.catSlug === c.slug)).filter(Boolean), ...conPrecio])].slice(0, 8);
    const info = [['Preventa', 'Productos en preventa', '#/preventa'], ['Envíos', 'Consultá zonas y costos', wa], ['Muestras', 'Tableros y displays', '#/categoria/muestras'], ['Atención', 'Escribinos por WhatsApp', wa]];
    return { titulo: 'Inicio', html: hogar(
      `<h1 class="visually-hidden">${esc(TIENDA.nombre)}${TIENDA.descripcion ? ' — ' + esc(TIENDA.descripcion) : ''}</h1>`,
      (banners.length ? `<section class="banners" aria-label="Destacados">${banners.map(b => `<a class="banner" href="${esc(b.href)}">${pase(fotosBanner(b), medio)}<span class="banner-txt"><small>${esc(b.eyebrow)}</small><strong>${esc(b.titulo)}</strong><span class="btn btn-sand">${esc(b.cta)}</span></span></a>`).join('')}</section>` : ''),
      `<h2 class="home-t">Categorías</h2><section class="cat-grid">${cats.filter(c => !c.mas).map(c => `<a class="cat-tile" href="#/categoria/${c.slug}">${pase(fotosDe(c), mini)}<strong>${esc(c.nombre)}</strong></a>`).join('')}</section>`,
      `<h2 class="home-t">Productos destacados</h2><div class="grilla">${lista.map(tarjeta).join('')}</div>`,
      `<section class="info-cards">${info.map(([t, s, h]) => `<a class="info-card" href="${h}"${h === wa ? ' target="_blank" rel="noopener"' : ''}><strong>${t}</strong><span>${s}</span></a>`).join('')}</section>`) };
  };

  vistas.preventa = r => listado(r, { titulo: 'Preventa', crumbs: ['Preventa'], base: productos.filter(p => p.preventa) });

  vistas.producto = ({ arg }) => {
    const p = productos.find(x => x.sku === arg); if (!p) return vistas.noEncontrado();
    const c = cats.find(x => x.slug === p.catSlug);
    cargarSpecs().then(() => { pintarSpecs(p.sku); pintarCalc(p.sku); });
    return { titulo: p.nombre, html: hogar(
      migas(c ? `<a href="#/categoria/${c.slug}">${esc(c.nombre)}</a>` : esc(p.categoria), esc(p.nombre)),
      `<div class="detalle"><div class="card-img">${foto(p, p.nombre, medio)}<span class="badges">${p.stock === false ? '<span class="badge badge-gris">Sin stock</span>' : ''}${p.preventa ? '<span class="badge badge-azul">Preventa disponible</span>' : ''}${Precios.badge(p)}</span></div>
        <div><p class="card-cat">${esc(p.categoria)}${p.subcategoria ? ' · ' + esc(p.subcategoria) : ''}</p><h1>${esc(p.nombre)}</h1><p class="card-sku">SKU: ${esc(p.sku)}</p><button class="link-btn" data-compartir="${esc(p.sku)}">Compartir</button>
          <p class="card-precio">${Precios.ficha(p)}</p>${p.descripcion ? `<p>${esc(p.descripcion)}</p>` : ''}
          <p id="unidad" class="muted"></p>
          <div id="calc" class="calc" data-sku="${esc(p.sku)}" hidden><label>¿Cuántos m² necesitás? <input id="m2" type="number" min="0" step="0.01" inputmode="decimal"></label>
            <label><input id="extra" type="checkbox"> Sumar 10% por recortes</label><p id="calc-res" role="status"></p></div>
          <div class="compra"><div class="qty"><button data-q="-1" aria-label="Menos">−</button><input id="cant" type="number" min="1" value="1" aria-label="Cantidad"><button data-q="1" aria-label="Más">+</button></div>
            <button class="btn btn-sand" data-agregar="${esc(p.sku)}">${p.preventa ? 'Reservar en preventa' : 'Agregar al carrito'}</button></div>
          <p id="aviso" role="status" class="muted">${p.stock === false ? 'Sin stock: podés pedirlo igual y te confirmamos plazos.' : ''}</p>
          <details class="detalles" open hidden><summary>Detalles del Producto${ico('chev-d', 'chev')}</summary><div id="specs" data-sku="${esc(p.sku)}"></div></details></div></div>`,
      complementos(p), similares(p)) };
  };

  vistas.carrito = () => {
    const l = leer().map(i => ({ ...i, p: productos.find(x => x.sku === i.sku) })).filter(i => i.p);
    if (!l.length) return { titulo: 'Carrito', html: hogar(migas('Carrito'), '<h1 class="titulo">Mi Carrito (0)</h1><p class="vacio">Tu carrito está vacío.</p><a class="btn btn-sand" href="#/">Seguir comprando</a>') };
    const { filas, totales, cotiz } = Precios.carrito(l);
    const nota = l.some(i => !i.p.precio) ? 'Sin contar los productos a consultar.' : '';
    const m2 = i => i.p.m2 ? `${cajas(i.qty)} = ${num(Math.round(i.qty * i.p.m2 * 1000) / 1000)} m²` : '';
    const resumen = totales.map(x => [['Subtotal', x.sub], ['Costos de envío', 'A coordinar'], [`IVA (${TIENDA.iva}%)`, x.iva], ['Total', x.total]]);
    const msg = `Hola! Quiero hacer este pedido (${codigo()}):\n` + filas.map(i => `• ${i.qty} x ${i.p.nombre} (SKU ${i.p.sku.replace(/-2$/, '')})${i.p.m2 ? ` [${m2(i)}]` : ''} — ${i.texto}${i.off ? ` (${i.off}% OFF)` : ''}${i.p.preventa ? ' [preventa]' : ''}`).join('\n')
      + resumen.map(r => '\n\n' + r.map(([k, v]) => `${k}: ${v}`).join('\n')).join('') + (cotiz ? `\n${cotiz}` : '') + (nota ? `\n${nota}` : '');
    pedido = msg;
    const largo = encodeURIComponent(msg).length > 1500;
    return { titulo: 'Carrito', html: hogar(migas('Carrito'), `<h1 class="titulo">Mi Carrito (${l.length})</h1><div class="carrito-2"><div>`,
      filas.map(i => `<div class="carrito-fila">${foto(i.p, '', mini)}<div><a href="#/producto/${encodeURIComponent(i.sku)}">${esc(i.p.nombre)}</a><p class="card-sku">SKU: ${esc(i.sku)}</p><p class="muted">${m2(i)}</p>${i.off ? `<p class="p-usd">${i.off}% OFF aplicado</p>` : i.falta ? `<p class="muted">Sumá ${i.falta} más para el ${i.p.off}% OFF</p>` : ''}</div>
        <div class="qty"><button data-q="-1" data-sku="${esc(i.sku)}" aria-label="Menos">−</button><span class="qn">${i.qty}</span><button data-q="1" data-sku="${esc(i.sku)}" aria-label="Más">+</button></div>
        <strong class="subt">${i.texto}</strong><button class="quitar" data-quitar="${esc(i.sku)}" aria-label="Quitar">×</button></div>`).join(''),
      formulario(), largo ? '<p class="muted">Es un pedido largo: al enviarlo se copia solo y lo pegás en el chat de WhatsApp.</p>' : '',
      '</div><aside><h2>Resumen</h2>', Precios.selector(l), resumen.map(r => `<dl class="resumen">${r.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`).join(''),
      `<p class="muted">${nota ? nota + '<br>' : ''}Otros métodos de pago: consultar</p><a class="btn btn-wa" data-enviar="1" target="_blank" rel="noopener" href="https://wa.me/${TIENDA.whatsapp}?text=${encodeURIComponent(msg)}">Enviar pedido por WhatsApp</a></aside></div>`,
      '<button class="link-btn" data-copiar="1">Copiar pedido</button> · <button class="link-btn" data-vaciar="1">Vaciar carrito</button>') };
  };

  app.addEventListener('click', e => {
    const a = e.target.closest('[data-enviar]'); if (!a) return;
    const falta = ['nombre', 'localidad', 'entrega'].find(k => !cliente[k]?.trim());
    if (falta) { e.preventDefault(); $('#falta').textContent = 'Completá nombre, localidad y entrega para enviar el pedido.'; $(`[data-dato="${falta}"]`).focus(); return; }
    const texto = completo(), corto = encodeURIComponent(texto).length <= 1800;
    a.href = `https://wa.me/${TIENDA.whatsapp}${corto ? '?text=' + encodeURIComponent(texto) : ''}`;
    if (!corto) copiar(texto).then(ok => notificar(ok ? 'Pedido copiado: pegalo en el chat de WhatsApp' : 'Pedido largo: usá "Copiar pedido" y pegalo en el chat', !ok));
  });
  app.addEventListener('input', e => {
    const k = e.target.dataset.dato;
    if (k) { cliente[k] = e.target.value; try { localStorage.setItem('datos', JSON.stringify(cliente)); } catch { /* sin storage */ } return; }
    const id = e.target.id; if (!['m2', 'extra', 'cant'].includes(id)) return;
    if (id !== 'cant') {
      const m = parseFloat($('#m2').value), c = porCaja($('#calc').dataset.sku);
      if (m > 0 && c) $('#cant').value = Math.max(1, Math.ceil(m * ($('#extra').checked ? 1.1 : 1) / c - 1e-9));
    }
    resumen();
  });
  app.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.compartir) {
      copiar(enlace(d.compartir)).then(ok => ok ? notificar('Link copiado al portapapeles') : notificar('No se pudo copiar. Usá la barra de direcciones.', true));
    } else if (d.copiar) {
      copiar(completo()).then(ok => notificar(ok ? 'Pedido copiado al portapapeles' : 'No se pudo copiar el pedido', !ok));
    } else if (d.agregar) {
      const q = Math.max(1, parseInt($('#cant').value, 10) || 1), l = leer(), i = l.find(x => x.sku === d.agregar);
      i ? i.qty += q : l.push({ sku: d.agregar, qty: q });
      const m = porCaja(d.agregar); if (m) l.find(x => x.sku === d.agregar).m2 = m;
      guardar(l); b.textContent = 'Agregado ✓';
      $('#aviso').innerHTML = 'Agregado al carrito. <a href="#/carrito">Ver carrito</a>';
    } else if (d.sumar) {
      const l = leer(), i = l.find(x => x.sku === d.sumar);
      i ? i.qty++ : l.push({ sku: d.sumar, qty: 1 }); guardar(l); b.textContent = 'Agregado ✓';
    } else if (d.q && d.sku) {
      const l = leer(), i = l.find(x => x.sku === d.sku); if (i) i.qty = Math.max(1, i.qty + +d.q); guardar(l); render();
    } else if (d.q) { const c = $('#cant'); c.value = Math.max(1, (parseInt(c.value, 10) || 1) + +d.q); resumen(); }
    else if (d.quitar) { guardar(leer().filter(x => x.sku !== d.quitar)); render(); }
    else if (d.vaciar) { guardar([]); codigoPedido = null; render(); }
  });
})();
