// Sugerencias de catálogos oficiales (CIE-10 en diagnósticos, CUPS en órdenes) al escribir el código o palabras. Solo propone: la persona elige; nada se completa solo.
(function () {
  var primero = document.querySelector('[data-cie10],[data-cups],[data-cum]');
  if (!primero || primero.dataset.orlCat) return;   // con la navegación mejorada este archivo puede ejecutarse dos veces
  primero.dataset.orlCat = '1';
  var base = document.baseURI.replace(/[^/]*$/, '');
  var tipos = [{ attr: 'cie10', ruta: 'cie10/buscar' }, { attr: 'cups', ruta: 'cups/buscar' }, { attr: 'cum', ruta: 'cum/buscar' }];
  // Si el CUPS de la consulta tiene diagnósticos configurados, el buscador y el código digitado solo aceptan esos.
  var campoDx = document.getElementById('DxBuscar'), cupsDx = campoDx && campoDx.getAttribute('data-dx-cups'), rutaDx = cupsDx && campoDx.getAttribute('data-dx-ruta');
  if (rutaDx) tipos[0].ruta = rutaDx;
  var lista = document.createElement('ul');
  lista.className = 'orl-cie-lista'; lista.setAttribute('role', 'listbox'); lista.hidden = true;
  document.body.appendChild(lista);
  document.addEventListener('focusin', function (e) { if (e.target !== actual) { clearTimeout(timer); seq++; cerrar(); } });   // al pasar a otro campo la lista siempre se cierra
  var actual = null, tipoActual = null, items = [], activo = -1, timer = null, seq = 0;

  function cerrar() { lista.hidden = true; items = []; activo = -1; }
  function marcar(i) {
    activo = i;
    Array.prototype.forEach.call(lista.children, function (li, k) { li.classList.toggle('orl-cie-activo', k === i); li.setAttribute('aria-selected', k === i); });
  }
  // Concentración(es) escritas en la descripción de un medicamento; ignora el tamaño del envase («FCO X 30ML», «X 20»).
  function concentracionDe(d) {
    if (!d) return '';
    var t = String(d).toUpperCase().replace(/\b(FCO|FRASCO|CAJA|BLISTER|TUBO|SOBRE)\b.*$/, '').replace(/\bX\s*\d.*$/, '');
    var re = /\d+(?:[.,]\d+)?\s*(?:MG|MCG|UG|G|UI|MEQ|%)(?:\s*\/\s*\d*(?:[.,]\d+)?\s*(?:ML|L|G|MG|DOSIS|H))?|\d+(?:[.,]\d+)?\s*ML\s*\/\s*\d+(?:[.,]\d+)?\s*ML/g;
    var m = t.match(re); if (!m) return '';
    var u = []; m.forEach(function (x) { x = x.replace(/\s+/g, ''); if (u.indexOf(x) < 0) u.push(x); });
    return u.join(' + ');
  }
  // Pone un diagnóstico en la primera fila libre (muestra otra fila si hace falta) y devuelve su campo de código; null si ya están todas ocupadas.
  window.orlAgregarDx = function (h) {
    var libre = null;
    for (var k = 1; k <= 20 && !libre; k++) { var c = document.getElementById('Dx' + k + 'Cod'); if (!c) break; if (!c.value.trim()) libre = c; }
    if (!libre) return null;
    var fila = libre.closest('[data-dx-fila]'); if (fila) fila.hidden = false;
    var desc = document.getElementById('Dx' + libre.getAttribute('data-cie10-grupo') + 'Desc');
    libre.value = h.codigo; desc.value = h.descripcion;
    [libre, desc].forEach(function (el) { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
    return libre;
  };
  function elegir(h) {
    if (h.forma) {   // campo «Forma farmacéutica»: solo se escribe la forma, nunca un medicamento
      actual.value = h.forma; actual.dispatchEvent(new Event('input', { bubbles: true })); actual.dispatchEvent(new Event('change', { bubbles: true }));
      cerrar(); actual.focus(); return;
    }
    var g = actual.getAttribute('data-' + tipoActual.attr + '-grupo');
    if (g === '0') {   // buscador general de diagnósticos: va a la primera fila libre (se muestra otra fila si hace falta)
      var cod0 = window.orlAgregarDx(h); actual.value = '';
      if (!cod0) { cerrar(); var av = document.getElementById('dx-agregar'); if (av) av.focus(); return; }
      cerrar(); cod0.focus(); return;
    }
    var sel = function (campo) { return document.querySelector('[data-' + tipoActual.attr + '="' + campo + '"][data-' + tipoActual.attr + '-grupo="' + g + '"]'); };
    var cod = sel('cod'), desc = sel('desc');
    cod.value = h.codigo; desc.value = h.descripcion;
    var cambiados = [cod, desc];
    // El maestro del CUM de la clínica no trae la concentración como columna: si falta, se toma de la descripción (p. ej. «75MG/3ML»).
    if (!h.concentracion) h.concentracion = concentracionDe(h.descripcion);
    ['principio', 'concentracion'].forEach(function (k) { var e = h[k] ? sel(k) : null; if (e) { e.value = h[k]; cambiados.push(e); } });
    // vía: una sola opción se escribe sola; si hay varias (p. ej. intravenosa o intramuscular) se muestran al llegar al campo
    var ev = sel('via');
    if (ev) {
      var ops = (h.vias && h.vias.length) ? h.vias : (h.via ? [h.via] : []);
      ev.dataset.vias = JSON.stringify(ops);
      if (ops.length === 1) { ev.value = ops[0]; cambiados.push(ev); } else if (ops.length > 1) { ev.value = ''; cambiados.push(ev); }
    }
    var ef = h.presentacion ? sel('forma') : null; if (ef) { ef.value = h.presentacion; cambiados.push(ef); }
    cambiados.forEach(function (el) { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
    cerrar(); actual.focus();
  }
  function mostrar(el, datos) {
    if (document.activeElement !== el) return;   // la lista solo existe mientras el campo tiene el cursor
    lista.innerHTML = '';
    items = datos;
    if (!datos.length) {   // sin resultados: se dice, en vez de dejar la lista vacía
      var vacio = document.createElement('li'); vacio.setAttribute('role', 'option'); vacio.className = 'orl-cie-vacio'; vacio.textContent = 'Sin resultados para \u00AB' + el.value.trim() + (rutaDx && tipoActual.attr === 'cie10' ? '» entre los diagnósticos configurados para el CUPS ' + cupsDx + ' de la consulta.' : '\u00BB en el cat\u00E1logo cargado.');
      lista.appendChild(vacio);
      var r0 = el.getBoundingClientRect(); lista.style.left = (r0.left + window.scrollX) + 'px'; lista.style.top = (r0.bottom + window.scrollY + 2) + 'px'; lista.style.minWidth = Math.max(r0.width, 360) + 'px';
      lista.hidden = false; return;
    }
    datos.forEach(function (h) {
      var li = document.createElement('li');
      li.setAttribute('role', 'option');
      if (h.forma) li.textContent = h.forma;
      else { var c = document.createElement('strong'); c.textContent = h.codigo; li.appendChild(c); li.appendChild(document.createTextNode('  ' + h.descripcion + (h.presentacion ? ' · ' + h.presentacion : ''))); }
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
    if (q.length < 2 && !tipo.forma) { cerrar(); return; }   // la lista de formas se despliega aun con el campo vacío
    var mi = ++seq;
    try {
      var r = await fetch(base + tipo.ruta + '?q=' + encodeURIComponent(q), { credentials: 'same-origin', headers: { 'Accept': 'application/json' } });
      if (!r.ok || mi !== seq || document.activeElement !== el || !el.offsetParent) return;   // si el campo ya perdió el foco o su sección se ocultó, no se muestra la lista
      var datos = await r.json(); if (datos.items) datos = datos.items;
      mostrar(el, tipo.forma ? datos.map(function (f) { return { forma: f }; }) : datos);
    } catch (e) { cerrar(); }
  }
  // Código CIE-10 digitado: solo mayúsculas, números y punto; al salir del campo se completa la descripción oficial o se avisa que no existe.
  function norm(c) { return c.replace(/\./g, '').toUpperCase(); }
  Array.prototype.forEach.call(document.querySelectorAll('[data-cie10="cod"]'), function (cod) {
    var g = cod.getAttribute('data-cie10-grupo');
    cod.addEventListener('input', function () { var t = cod.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (t !== cod.value) cod.value = t; });
    // La descripción del catálogo no se edita ni se enfoca: al terminar el código el cursor pasa al tipo de diagnóstico.
    function irATipo() { clearTimeout(timer); seq++; cerrar(); var t = document.getElementById('Dx' + g + 'Tipo'); if (t && !t.disabled) t.focus(); }
    if (cod.getAttribute('data-catalogo') === '1') {
      var d0 = document.getElementById('Dx' + g + 'Desc');
      if (d0) d0.addEventListener('focus', function () { d0.blur(); irATipo(); });
      cod.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); cod.dispatchEvent(new Event('change', { bubbles: true })); irATipo(); } });
    }
    cod.addEventListener('change', async function () {
      if (cod.getAttribute('data-catalogo') !== '1') return;
      var desc = document.getElementById('Dx' + g + 'Desc'), aviso = document.getElementById('dx-aviso-' + g), q = cod.value.trim();
      function ponerAviso(t) { if (aviso) { aviso.textContent = t; aviso.hidden = !t; } }
      if (!q) { desc.value = ''; ponerAviso(''); desc.dispatchEvent(new Event('change', { bubbles: true })); return; }
      try {
        var r = await fetch(base + tipos[0].ruta + '?q=' + encodeURIComponent(q), { credentials: 'same-origin', headers: { 'Accept': 'application/json' } });
        if (!r.ok) return;
        var resp = await r.json(), lista = resp.items || resp, ex = lista.filter(function (x) { return norm(x.codigo) === norm(q); })[0];
        if (cod.value.trim() !== q) return;   // cambió o se vació mientras respondía el servidor
        if (ex) { cod.value = norm(ex.codigo); desc.value = ex.descripcion; ponerAviso(''); }
        else if (rutaDx) {   // no permitido: se quita del renglón y se dice por qué
          cod.value = ''; desc.value = '';
          ponerAviso(resp.noAplican ? 'El diagnóstico «' + q + '» no aplica al sexo o la edad de este paciente; no se agregó.' : 'El diagnóstico «' + q + '» no está configurado para el CUPS ' + cupsDx + ' de la consulta; no se agregó. Se permiten: ' + resp.codigos.join(', ') + (resp.configurados > 12 ? '…' : '') + '.');
          if (aviso) aviso.dataset.quitado = '1';
          cod.dispatchEvent(new Event('input', { bubbles: true })); clearTimeout(timer); seq++; cerrar();
        }
        else { desc.value = ''; ponerAviso('El c\u00F3digo \u00AB' + q + '\u00BB no est\u00E1 en el cat\u00E1logo CIE-10. Elija uno de la lista o use el buscador.'); }
        desc.dispatchEvent(new Event('change', { bubbles: true }));
      } catch (e) { }
    });
  });

  tipos.forEach(function (tipo) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-' + tipo.attr + ']'), function (el) {
      if (tipo.attr === 'cum' && ['cod', 'desc', 'forma'].indexOf(el.getAttribute('data-cum')) < 0) return;   // vía, concentración, etc.: no proponen medicamentos
      var tp = (tipo.attr === 'cum' && el.getAttribute('data-cum') === 'forma') ? { attr: 'cum', ruta: 'cum/formas', forma: true } : tipo;
      el.addEventListener('input', function () { actual = el; tipoActual = tp; clearTimeout(timer); timer = setTimeout(function () { buscar(el, tp); }, 250); });
      el.addEventListener('focus', function () { actual = el; tipoActual = tp; if (tp.forma) buscar(el, tp); });
      if (tp.forma) { el.addEventListener('click', function () { actual = el; tipoActual = tp; if (lista.hidden) buscar(el, tp); }); el.classList.add('orl-desplegable'); }
      el.addEventListener('blur', function () { clearTimeout(timer); seq++; setTimeout(cerrar, 150); });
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


/* Campo «Vía»: al llegar a él se muestran automáticamente las vías posibles del medicamento elegido (p. ej. intravenosa / intramuscular). */
(function () {
  var lista = null;
  function cerrar() { if (lista) { lista.remove(); lista = null; } }
  function elegir(campo, v) { campo.value = v; campo.dispatchEvent(new Event('input', { bubbles: true })); campo.dispatchEvent(new Event('change', { bubbles: true })); cerrar(); }
  function mostrar(campo) {
    cerrar();
    var ops = []; try { ops = JSON.parse(campo.dataset.vias || '[]'); } catch (x) { }
    if (ops.length < 2) return;
    lista = document.createElement('ul'); lista.className = 'orl-vias-lista'; lista.setAttribute('role', 'listbox'); lista.setAttribute('aria-label', 'Vías de administración');
    ops.forEach(function (v) {
      var li = document.createElement('li'); li.setAttribute('role', 'option'); li.tabIndex = 0; li.textContent = v;
      li.addEventListener('mousedown', function (e) { e.preventDefault(); elegir(campo, v); });
      li.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); elegir(campo, v); campo.focus(); } else if (e.key === 'ArrowDown' && li.nextSibling) li.nextSibling.focus(); else if (e.key === 'ArrowUp' && li.previousSibling) li.previousSibling.focus(); else if (e.key === 'Escape') { cerrar(); campo.focus(); } });
      lista.appendChild(li);
    });
    var r = campo.getBoundingClientRect();
    lista.style.left = (r.left + window.scrollX) + 'px'; lista.style.top = (r.bottom + window.scrollY + 2) + 'px'; lista.style.minWidth = r.width + 'px';
    document.body.appendChild(lista);
  }
  document.addEventListener('focusin', function (e) { var t = e.target; if (t && t.matches && t.matches('[data-cum="via"]')) { if (!t.value.trim()) mostrar(t); } else if (lista && !lista.contains(t)) cerrar(); });
  document.addEventListener('keydown', function (e) { var t = e.target; if (lista && t && t.matches && t.matches('[data-cum="via"]') && e.key === 'ArrowDown') { e.preventDefault(); lista.firstChild.focus(); } });
  document.addEventListener('click', function (e) { if (lista && !lista.contains(e.target) && !(e.target.matches && e.target.matches('[data-cum="via"]'))) cerrar(); });
})();

/* «Mostrar diagnósticos»: lista los configurados para el CUPS de la consulta (o todo el catálogo) y los agrega a la atención sin cerrar la ventana. */
(function () {
  var caja = document.querySelector('[data-dx-lista]'), abrir = document.getElementById('dx-mostrar');
  if (!caja || !abrir || caja.dataset.orlInit) return; caja.dataset.orlInit = '1';
  var url = document.baseURI.replace(/[^/]*$/, '') + caja.getAttribute('data-dx-lista');
  var info = document.getElementById('orl-dxl-info'), q = document.getElementById('orl-dxl-q'), ul = document.getElementById('orl-dxl-items'), mas = document.getElementById('orl-dxl-mas');
  var pag = 1, seq = 0, timer = null;
  function usados() { return Array.prototype.map.call(document.querySelectorAll('[data-dx-fila] input[data-cie10="cod"]'), function (c) { return c.value.trim().toUpperCase(); }); }
  function marcar(b, si) { b.disabled = si; b.textContent = si ? '✓ Agregado' : 'Agregar'; }
  function fila(x, ya) {
    var li = document.createElement('li'), cod = document.createElement('code'), d = document.createElement('span'), b = document.createElement('button');
    cod.textContent = x.codigo; d.textContent = x.descripcion; b.type = 'button'; b.className = 'btn btn-sm btn-outline-primary'; b.setAttribute('aria-label', 'Agregar ' + x.codigo + ' ' + x.descripcion);
    marcar(b, ya.indexOf(x.codigo) >= 0);
    b.addEventListener('click', function () {
      if (window.orlAgregarDx({ codigo: x.codigo, descripcion: x.descripcion })) { marcar(b, true); q.focus(); }
      else info.textContent = 'Ya están ocupados todos los renglones de diagnóstico: quite uno para agregar otro.';
    });
    li.append(cod, d, b); return li;
  }
  async function cargar(nueva) {
    if (nueva) pag = 1;
    var n = ++seq; mas.disabled = true;
    try {
      var r = await fetch(url + '?q=' + encodeURIComponent(q.value.trim()) + '&pag=' + pag, { credentials: 'same-origin', headers: { 'Accept': 'application/json' } });
      if (n !== seq) return;
      if (!r.ok) throw new Error(r.status);
      var d = await r.json(); if (n !== seq) return;
      if (nueva) ul.textContent = '';
      var ya = usados(); d.items.forEach(function (x) { ul.appendChild(fila(x, ya)); });
      var t = q.value.trim(), codigos = (d.codigos || []).join(', ') + (d.configurados > 12 ? '…' : '');
      var otros = d.noAplican ? (d.noAplican === 1 ? ' 1 no se muestra porque no aplica' : ' ' + d.noAplican + ' no se muestran porque no aplican') + ' al sexo o la edad del paciente.' : '';
      var cuantos = d.total === 0 ? (!d.soloCups ? 'No hay diagnósticos con ese filtro.'
        : d.noAplican ? (t ? 'Los que coinciden con «' + t + '»' : 'Los configurados (' + codigos + ')') + ' no aplican al sexo o la edad de este paciente.'
        : t ? 'Ninguno de los configurados (' + codigos + ') coincide con «' + t + '».'
        : 'Los códigos configurados (' + codigos + ') no están en el catálogo CIE-10 de la empresa: revíselos en «Reglas CUPS» o actualice el catálogo.') : d.total + (d.total === 1 ? ' diagnóstico' : ' diagnósticos') + (ul.children.length < d.total ? ' (se muestran ' + ul.children.length + ')' : '') + '.' + otros;
      info.textContent = (d.soloCups ? 'Configurados para el CUPS ' + d.cups + ' de la consulta. ' : d.cups ? 'El CUPS ' + d.cups + ' no tiene diagnósticos configurados: se muestra todo el catálogo. ' : 'La consulta no tiene CUPS: se muestra todo el catálogo. ') + cuantos;
      mas.hidden = ul.children.length >= d.total; mas.disabled = false;
    } catch (e) { if (n === seq) { info.textContent = 'No se pudo cargar la lista. Revise la conexión y vuelva a intentarlo.'; mas.disabled = false; } }
  }
  abrir.addEventListener('click', function () { q.value = ''; info.textContent = 'Cargando…'; ul.textContent = ''; cargar(true); });
  q.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { cargar(true); }, 300); });
  mas.addEventListener('click', function () { pag++; cargar(false); });
})();
