// Buscador de lo que se cobra en la cuenta: según el tipo (servicio, laboratorio, imagen, medicamento) propone los del maestro al escribir el código o el nombre.
// Los eventos van en el documento para que funcione aunque la página llegue por navegación mejorada; la lista se pone dentro de la ventana emergente para que quede encima de ella.
(function () {
  var lista = document.createElement('ul'), campo = null, items = [], activo = -1, timer = null, seq = 0;
  lista.className = 'orl-cie-lista'; lista.id = 'orl-cobros-lista'; lista.setAttribute('role', 'listbox'); lista.setAttribute('aria-label', 'Ítems del maestro'); lista.hidden = true;
  function parte(el, k) { return el.form && el.form.querySelector('[data-cobro="' + k + '"]'); }
  function esCampo(t) { return t && t.matches && t.matches('input[data-cobro="cod"],input[data-cobro="desc"],input[data-varios]'); }
  // Campo de varios códigos separados por coma (data-varios = dirección del buscador): se busca lo último que se escribe y al elegir se agrega su código.
  var CODIGO = /^[a-z]\d[a-z0-9.]*$/i;
  function ultimo(el) {
    var v = el.value, i = v.lastIndexOf(',') + 1, w = v.slice(i).trim().split(/\s+/);
    if (w.length > 1 && w.slice(0, -1).every(function (x) { return CODIGO.test(x); })) i = v.lastIndexOf(w[w.length - 1]);
    return { inicio: i, texto: v.slice(i).trim() };
  }
  function cerrar() { clearTimeout(timer); seq++; lista.hidden = true; items = []; activo = -1; if (campo) { campo.setAttribute('aria-expanded', 'false'); campo.removeAttribute('aria-activedescendant'); } }
  function marcar(i) {
    activo = i;
    Array.prototype.forEach.call(lista.children, function (li, k) { li.classList.toggle('orl-cie-activo', k === i); li.setAttribute('aria-selected', k === i); if (k === i) li.scrollIntoView({ block: 'nearest' }); });
    if (campo && i >= 0) campo.setAttribute('aria-activedescendant', 'orl-cobro-' + i);
  }
  function elegir(h) {
    if (campo.dataset.varios) {
      var u = ultimo(campo), antes = campo.value.slice(0, u.inicio).trim(), el = campo, nota = document.getElementById(el.id + '-elegidos');
      el.value = (antes && !antes.endsWith(',') ? antes + ',' : antes) + (antes ? ' ' : '') + h.codigo + ', '; cerrar(); el.focus();
      if (nota) { var li = document.createElement('li'), c = document.createElement('strong'); c.textContent = h.codigo + ' '; li.append(c, h.descripcion); nota.appendChild(li); }
      return;
    }
    var cod = parte(campo, 'cod'), desc = parte(campo, 'desc'), f = campo.form;
    cod.value = h.codigo; desc.value = h.descripcion; cerrar();
    var v = f.querySelector('input[inputmode="decimal"]'); (v || desc).focus();
  }
  function mostrar(el, datos) {
    campo = el; items = datos; lista.textContent = '';
    if (!datos.length) { var n = document.createElement('li'); n.className = 'orl-cie-vacio'; n.textContent = 'Sin resultados para «' + (el.dataset.varios ? ultimo(el).texto : el.value.trim()) + '» en el maestro cargado.'; lista.appendChild(n); }
    datos.forEach(function (h, i) {
      var li = document.createElement('li'), c = document.createElement('strong'); li.id = 'orl-cobro-' + i; li.setAttribute('role', 'option');
      c.textContent = h.codigo; li.append(c, h.descripcion + (h.presentacion ? ' · ' + h.presentacion : ''));
      li.addEventListener('mousedown', function (e) { e.preventDefault(); elegir(h); });
      lista.appendChild(li);
    });
    var d = el.closest('dialog[open]'), casa = d || document.body, r = el.getBoundingClientRect(), dr = d ? d.getBoundingClientRect() : { left: -window.scrollX, top: -window.scrollY };
    casa.appendChild(lista);
    var ancho = Math.max(r.width, Math.min(360, (d ? d.clientWidth : document.documentElement.clientWidth) - 24)), max = (d ? d.clientWidth : document.documentElement.clientWidth) - ancho - 12;
    lista.style.width = ancho + 'px'; lista.style.left = Math.max(12, Math.min(r.left - dr.left, max)) + 'px';
    lista.style.top = (r.bottom - dr.top + (d ? d.scrollTop : 0) + 2) + 'px';
    lista.hidden = false; lista.scrollTop = 0; activo = -1; el.setAttribute('aria-expanded', 'true'); el.setAttribute('aria-controls', lista.id);
  }
  async function buscar(el) {
    var varios = el.dataset.varios, q = varios ? ultimo(el).texto : el.value.trim(), t = varios ? null : parte(el, 'tipo'); if (q.length < 2 || !varios && (!t || t.value === 'Otro')) { cerrar(); return; }
    var mi = ++seq;
    try {
      var r = await fetch(document.baseURI.replace(/[^/]*$/, '') + (varios ? varios + '?q=' : 'cobros/buscar?tipo=' + encodeURIComponent(t.value) + '&q=') + encodeURIComponent(q), { credentials: 'same-origin', headers: { 'Accept': 'application/json' } });
      if (!r.ok) return; var datos = await r.json();
      if (mi === seq && document.activeElement === el) mostrar(el, datos);
    } catch (e) { cerrar(); }
  }
  // «Otro servicio» no lleva código; en los demás tipos el nombre también busca.
  function ajustar(t) {
    if (!t || !t.form) return; var cod = parte(t, 'cod'), desc = parte(t, 'desc'), otro = t.value === 'Otro';
    if (cod) { cod.disabled = otro; if (otro) cod.value = ''; }
    if (desc) desc.placeholder = otro ? 'Escriba el servicio que se cobra' : 'Escriba el nombre y elija de la lista';
  }
  document.addEventListener('input', function (e) {
    var t = e.target; if (!esCampo(t) || !e.isTrusted) return;
    var tipo = t.dataset.varios ? null : parte(t, 'tipo'); if (tipo && tipo.value !== 'Otro') { var par = parte(t, t.dataset.cobro === 'cod' ? 'desc' : 'cod'); if (par) par.value = ''; }   // el código y el nombre siempre son del mismo ítem
    campo = t; clearTimeout(timer); timer = setTimeout(function () { buscar(t); }, 250);
  });
  document.addEventListener('change', function (e) {
    var t = e.target; if (!t.matches || !t.matches('select[data-cobro="tipo"]')) return;
    var cod = parte(t, 'cod'), desc = parte(t, 'desc'); if (cod) cod.value = ''; if (desc) desc.value = ''; ajustar(t); cerrar(); if (desc) desc.focus();
  });
  document.addEventListener('focusin', function (e) { if (e.target !== campo) cerrar(); if (e.target.form) ajustar(parte(e.target, 'tipo')); });
  document.addEventListener('focusout', function (e) { if (e.target === campo) cerrar(); });
  document.addEventListener('keydown', function (e) {
    if (lista.hidden || e.target !== campo) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); marcar(Math.min(items.length - 1, activo + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); marcar(Math.max(0, activo - 1)); }
    else if (e.key === 'Enter' && campo.dataset.varios && activo < 0 && CODIGO.test(ultimo(campo).texto)) cerrar();   // escribió un código completo: se envía tal cual (J36 es toda la categoría)
    else if (e.key === 'Enter' && items.length) { e.preventDefault(); elegir(items[Math.max(0, activo)]); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(); }
  }, true);
})();
