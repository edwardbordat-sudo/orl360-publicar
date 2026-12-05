// Sugerencias de catálogos oficiales (CIE-10 en diagnósticos, CUPS en órdenes) al escribir el código o palabras. Solo propone: la persona elige; nada se completa solo.
(function () {
  var base = document.baseURI.replace(/[^/]*$/, '');
  var tipos = [{ attr: 'cie10', ruta: 'cie10/buscar' }, { attr: 'cups', ruta: 'cups/buscar' }, { attr: 'cum', ruta: 'cum/buscar' }];
  var lista = document.createElement('ul');
  lista.className = 'orl-cie-lista'; lista.setAttribute('role', 'listbox'); lista.hidden = true;
  document.body.appendChild(lista);
  var actual = null, tipoActual = null, items = [], activo = -1, timer = null, seq = 0;

  function cerrar() { lista.hidden = true; items = []; activo = -1; }
  function marcar(i) {
    activo = i;
    Array.prototype.forEach.call(lista.children, function (li, k) { li.classList.toggle('orl-cie-activo', k === i); li.setAttribute('aria-selected', k === i); });
  }
  function elegir(h) {
    var g = actual.getAttribute('data-' + tipoActual.attr + '-grupo');
    var sel = function (campo) { return document.querySelector('[data-' + tipoActual.attr + '="' + campo + '"][data-' + tipoActual.attr + '-grupo="' + g + '"]'); };
    var cod = sel('cod'), desc = sel('desc');
    cod.value = h.codigo; desc.value = h.descripcion;
    var cambiados = [cod, desc];
    ['principio', 'concentracion', 'via'].forEach(function (k) { var e = h[k] ? sel(k) : null; if (e) { e.value = h[k]; cambiados.push(e); } });
    cambiados.forEach(function (el) { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
    cerrar(); actual.focus();
  }
  function mostrar(el, datos) {
    lista.innerHTML = '';
    items = datos;
    if (!datos.length) { cerrar(); return; }
    datos.forEach(function (h) {
      var li = document.createElement('li');
      li.setAttribute('role', 'option');
      var c = document.createElement('strong'); c.textContent = h.codigo;
      li.appendChild(c); li.appendChild(document.createTextNode('  ' + h.descripcion + (h.presentacion ? ' · ' + h.presentacion : '')));
      li.addEventListener('mousedown', function (e) { e.preventDefault(); elegir(h); });
      lista.appendChild(li);
    });
    var r = el.getBoundingClientRect();
    lista.style.left = (r.left + window.scrollX) + 'px';
    lista.style.top = (r.bottom + window.scrollY + 2) + 'px';
    lista.style.minWidth = Math.max(r.width, 360) + 'px';
    lista.hidden = false; marcar(-1);
  }
  async function buscar(el, tipo) {
    var q = el.value.trim();
    if (q.length < 2) { cerrar(); return; }
    var mi = ++seq;
    try {
      var r = await fetch(base + tipo.ruta + '?q=' + encodeURIComponent(q), { credentials: 'same-origin', headers: { 'Accept': 'application/json' } });
      if (!r.ok || mi !== seq) return;
      mostrar(el, await r.json());
    } catch (e) { cerrar(); }
  }
  tipos.forEach(function (tipo) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-' + tipo.attr + ']'), function (el) {
      el.addEventListener('input', function () { actual = el; tipoActual = tipo; clearTimeout(timer); timer = setTimeout(function () { buscar(el, tipo); }, 250); });
      el.addEventListener('focus', function () { actual = el; tipoActual = tipo; });
      el.addEventListener('blur', function () { setTimeout(cerrar, 150); });
      el.addEventListener('keydown', function (e) {
        if (lista.hidden) return;
        if (e.key === 'ArrowDown') { e.preventDefault(); marcar(Math.min(items.length - 1, activo + 1)); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); marcar(Math.max(0, activo - 1)); }
        else if (e.key === 'Enter' && activo >= 0) { e.preventDefault(); elegir(items[activo]); }
        else if (e.key === 'Escape') { cerrar(); }
      });
    });
  });
})();
