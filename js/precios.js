/* precios.js — margen, dólar blue, descuentos por cantidad y formato. */
window.Precios = (() => {
  const g = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const s = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin storage */ } };
  let blue = g('blue'), sel = g('moneda') || 'USD';
  const fmt = (v, m) => `${m} ${v.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const r2 = v => Math.round(v * 100) / 100;
  const m2 = p => r2(p.precio * (1 + TIENDA.margen / 100));
  const venta = p => r2(p.precio * (1 + TIENDA.margen / 100) * (p.unidad === 'm²' && p.m2 ? p.m2 : 1));
  const conv = (v, m, a) => m === 'USD' && a === 'ARS' && blue ? [v * blue.v, 'ARS'] : [v, m];
  const ver = (v, m) => fmt(...conv(v, m, sel));
  const por = p => p.unidad === 'm²' ? (p.m2 ? 'caja' : 'm²') : p.unidad;
  const orden = p => p.precio ? conv(venta(p), p.moneda, 'ARS')[0] : 0;
  const cond = p => `A partir de ${p.min} ${p.unidades ? 'unidades' : p.min > 1 ? 'cajas' : 'caja'}${p.comb ? ' combinables' : ''}`;
  const badge = p => p.off ? `<span class="badge badge-off">${p.off}% OFF<br>${cond(p)}</span>` : '';
  const tarjeta = p => p.precio ? `${ver(venta(p), p.moneda)} <small>por ${por(p)} + IVA</small>` : 'Consultar';
  const linea = (v, m, p) => `<span class="p-${m.toLowerCase()}">${fmt(v, m)}</span> <small>por ${por(p)} + IVA${p.unidad === 'm²' && p.m2 ? ` <span class="xm2">(${fmt(conv(m2(p), p.moneda, m)[0], m)} el m²)</span>` : ''}</small>`;
  const ficha = p => {
    if (!p.precio) return 'Consultar';
    let h = linea(venta(p), p.moneda, p);
    if (p.moneda === 'USD') h += '<br>' + (blue ? linea(venta(p) * blue.v, 'ARS', p) : '<small>Precio en ARS no disponible</small>');
    return h + `${p.off ? `<small class="promo">${p.off}% OFF ${cond(p).replace('A partir', 'a partir')}</small>` : ''}<small class="leyenda">Otros métodos de pago: consultar${p.reposicion ? `<br>Reposición estimada: ${p.reposicion}` : ''}${p.nota ? `<br>${p.nota}` : ''}${p.max ? `<br>Máximo ${p.max} unidad` : ''}</small>`;
  };
  /* líneas del carrito: suma cantidades combinables y arma totales por moneda */
  const carrito = l => {
    const clave = p => p.comb ? `${p.subcategoria || p.categoria}|${p.min}|${p.off}` : p.sku;
    const n = {}; l.forEach(i => { n[clave(i.p)] = (n[clave(i.p)] || 0) + i.qty; });
    const ars = sel === 'ARS' || l.some(i => i.p.moneda === 'ARS'), tot = {};
    const filas = l.map(i => {
      const off = i.p.off && n[clave(i.p)] >= i.p.min ? i.p.off : 0;
      const [sub, m] = conv(r2(venta(i.p) * i.qty * (1 - off / 100)), i.p.moneda, ars ? 'ARS' : 'USD');
      if (i.p.precio) tot[m] = (tot[m] || 0) + r2(sub);
      return { ...i, off, falta: i.p.off && !off ? i.p.min - n[clave(i.p)] : 0, texto: i.p.precio ? fmt(sub, m) : 'Consultar' };
    });
    const totales = Object.entries(tot).map(([m, v]) => { const iva = r2(v * TIENDA.iva / 100); return { sub: fmt(v, m), iva: fmt(iva, m), total: fmt(v + iva, m) }; });
    return { filas, totales, cotiz: '' };
  };
  const repintar = () => window.Tienda?.render();
  const selector = l => l.every(i => i.p.moneda === 'ARS') || l.some(i => i.p.moneda === 'ARS') ? '' : `<div class="sel-moneda" role="group" aria-label="Moneda del total">Ver en ${['USD', 'ARS'].map(m => `<button type="button" data-moneda="${m}" aria-pressed="${sel === m}">${m}</button>`).join('')}</div>`;
  document.addEventListener('click', e => { const b = e.target.closest('[data-moneda]'); if (!b) return; sel = b.dataset.moneda; s('moneda', sel); repintar(); });
  document.addEventListener('DOMContentLoaded', () => {
    fetch('https://dolarapi.com/v1/dolares/blue').then(r => r.ok ? r.json() : Promise.reject()).then(d => {
      const v = (d.compra + d.venta) / 2; if (!(v > 0)) return;
      blue = { v, f: new Date(d.fechaActualizacion).toLocaleDateString('es-AR') }; s('blue', blue); repintar();
    }).catch(() => { /* queda la última cotización guardada, con su fecha */ });
  });
  return { selector, ver, venta, orden, badge, tarjeta, ficha, carrito };
})();
