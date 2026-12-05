// Sugerencias CIE-10 al escribir el código o palabras del diagnóstico. Solo propone: el médico elige; nada se completa solo.
(function () {
  var campos = document.querySelectorAll('[data-cie10]');
  if (!campos.length) return;
  var base = document.baseURI.replace(/[^/]*$/, '');
  var lista = document.createElement('ul');
  lista.className = 'orl-cie-lista'; lista.setAttribute('role', 'listbox'); lista.hidden = true;
  document.body.appendChild(lista);
  var actual = null, items = [], activo = -1, timer = null, seq = 0;

  function cerrar() { lista.hidden = true; items = []; activo = -1; }
  function marcar(i) {
    activo = i;
    Array.prototype.forEach.call(lista.children, function (li, k) { li.classList.toggle('orl-cie-activo', k === i); li.setAttribute('aria-selected', k === i); });
  }
  function elegir(h) {
    var g = actual.getAttribute('data-cie10-grupo');
    var cod = document.querySelector('[data-cie10="cod"][data-cie10-grupo="' + g + '"]');
    var desc = document.querySelector('[data-cie10="desc"][data-cie10-grupo="' + g + '"]');
    cod.value = h.codigo; desc.value = h.descripcion;
    [cod, desc].forEach(function (el) { el.dispatchEvent(new Event('input', { bubbles: true })); });
    cerrar(); actual.focus();
  }
  function mostrar(el, datos) {
    lista.innerHTML = '';
    items = datos;
    if (!datos.length) { cerrar(); return; }
    datos.forEach(function (h, k) {
      var li = document.createElement('li');
      li.setAttribute('role', 'option');
      var c = document.createElement('strong'); c.textContent = h.codigo;
      li.appendChild(c); li.appendChild(document.createTextNode('  ' + h.descripcion));
      li.addEventListener('mousedown', function (e) { e.preventDefault(); elegir(h); });
      lista.appendChild(li);
    });
    var r = el.getBoundingClientRect();
    lista.style.left = (r.left + window.scrollX) + 'px';
    lista.style.top = (r.bottom + window.scrollY + 2) + 'px';
    lista.style.minWidth = Math.max(r.width, 360) + 'px';
    lista.hidden = false; marcar(-1);
  }
  async function buscar(el) {
    var q = el.value.trim();
    if (q.length < 2) { cerrar(); return; }
    var mi = ++seq;
    try {
      var r = await fetch(base + 'cie10/buscar?q=' + encodeURIComponent(q), { credentials: 'same-origin', headers: { 'Accept': 'application/json' } });
      if (!r.ok || mi !== seq) return;
      mostrar(el, await r.json());
    } catch (e) { cerrar(); }
  }
  Array.prototype.forEach.call(campos, function (el) {
    el.addEventListener('input', function () { actual = el; clearTimeout(timer); timer = setTimeout(function () { buscar(el); }, 250); });
    el.addEventListener('focus', function () { actual = el; });
    el.addEventListener('blur', function () { setTimeout(cerrar, 150); });
    el.addEventListener('keydown', function (e) {
      if (lista.hidden) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); marcar(Math.min(items.length - 1, activo + 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); marcar(Math.max(0, activo - 1)); }
      else if (e.key === 'Enter' && activo >= 0) { e.preventDefault(); elegir(items[activo]); }
      else if (e.key === 'Escape') { cerrar(); }
    });
  });
})();
