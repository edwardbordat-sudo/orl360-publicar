// «Motivo y enfermedad actual»: mapa de síntomas (primera consulta) y seguimiento frente a la atención anterior (control).
// Los datos estructurados viajan en el campo oculto MotivoDatos (JSON) con data-draft: el autoguardado los guarda junto con el resto.
// Nada se escribe solo en el relato: «Agregar al relato» añade el texto al final de Enfermedad actual, que el médico puede editar.
(function () {
  var raiz = document.getElementById('orl-me');
  if (!raiz || raiz.dataset.orlInit) return; raiz.dataset.orlInit = '1';
  var form = document.getElementById('atencion-form');
  var editable = raiz.dataset.editable === '1';
  var oculto = document.getElementById('MotivoDatos');
  var NOMBRE = { oido: 'Oído', nariz: 'Nariz', garganta: 'Garganta', cuello: 'Cuello' };
  var LADO = { derecho: 'derecho', izquierdo: 'izquierdo', ambos: 'ambos lados' };
  var ESTADO = { mejoro: 'Mejoró', igual: 'Igual', empeoro: 'Empeoró', sin: 'Sin registrar' };
  var estado = { modo: raiz.dataset.modo === 'control' ? 'control' : 'primera', sintomas: [], evolucion: { estado: 'sin', nota: '', refId: 0 } };
  var zona = '', editando = -1;

  function $(id) { return document.getElementById(id); }
  function radios(nombre) { return Array.prototype.slice.call(raiz.querySelectorAll('input[name="' + nombre + '"]')); }
  function lista(nombre) { var c = raiz.querySelector('select[name="' + nombre + '"]'); return c; }   // zona y lado son listas desplegables; el resto, botones de opción
  function valorRadio(nombre) { var l = lista(nombre); if (l) return l.value; var r = radios(nombre).filter(function (x) { return x.checked; })[0]; return r ? r.value : ''; }
  function marcarRadio(nombre, v) { var l = lista(nombre); if (l) { l.value = v; return; } radios(nombre).forEach(function (x) { x.checked = x.value === v; }); }
  function admiteLado(z) { return z === 'oido' || z === 'nariz' || z === 'cuello'; }
  function nombreLugar(s) { return NOMBRE[s.zona] + (s.lado ? ' ' + LADO[s.lado] : ''); }

  function leer() {
    var j = null; try { j = oculto && oculto.value ? JSON.parse(oculto.value) : null; } catch (e) { }
    if (j && typeof j === 'object') {
      if (j.modo === 'control' || j.modo === 'primera') estado.modo = j.modo;
      estado.sintomas = Array.isArray(j.sintomas) ? j.sintomas.filter(function (s) { return s && NOMBRE[s.zona]; }) : [];
      var e = j.evolucion || {};
      estado.evolucion = { estado: ESTADO[e.estado] ? e.estado : 'sin', nota: typeof e.nota === 'string' ? e.nota : '', refId: +e.refId || 0 };
    }
  }
  function persistir() {
    if (!oculto) return;
    estado.evolucion.refId = refActual();
    oculto.value = JSON.stringify({ v: 1, modo: estado.modo, sintomas: estado.sintomas, evolucion: estado.evolucion });
    oculto.dispatchEvent(new Event('input', { bubbles: true })); oculto.dispatchEvent(new Event('change', { bubbles: true }));
  }

  // ---- modo
  function aplicarModo() { raiz.dataset.modo = estado.modo; marcarRadio('ModoUi', estado.modo); }
  radios('ModoUi').forEach(function (r) { r.addEventListener('change', function () { if (!r.checked) return; estado.modo = r.value; aplicarModo(); persistir(); }); });

  // ---- zona
  function resaltar() {
    Array.prototype.forEach.call(raiz.querySelectorAll('.orl-zona'), function (g) { g.classList.toggle('orl-zona-sel', !!zona && g.dataset.zona === zona); });
    var t = $('orl-zona-txt'); if (t) { t.textContent = zona ? 'Zona seleccionada: ' + NOMBRE[zona] + '.' : 'Ninguna zona seleccionada.'; t.classList.toggle('orl-zona-ok', !!zona); }
    var l = $('orl-lado'); if (l) l.hidden = !admiteLado(zona);
    if (!admiteLado(zona)) marcarRadio('SLado', '');
  }
  function elegirZona(z, lado) { zona = z; marcarRadio('SZona', z); if (lado && admiteLado(z)) marcarRadio('SLado', lado); resaltar(); error(''); }
  var selZona = lista('SZona'); if (selZona) selZona.addEventListener('change', function () { elegirZona(selZona.value); });
  Array.prototype.forEach.call(raiz.querySelectorAll('.orl-zona'), function (g) {
    g.addEventListener('click', function () { if (editable) elegirZona(g.dataset.zona, g.dataset.lado || ''); });
  });
  function error(m) { var e = $('orl-s-error'); if (e) { e.textContent = m; e.hidden = !m; } }

  // ---- lista de síntomas
  function limpiarFormulario() {
    zona = ''; editando = -1; marcarRadio('SZona', ''); marcarRadio('SLado', '');
    $('SInicio').value = ''; $('SRefiere').value = ''; resaltar(); error('');
    $('orl-s-agregar').textContent = 'Agregar síntoma'; $('orl-s-cancelar').hidden = true;
  }
  function textoSintoma(s) {
    return nombreLugar(s) + (s.inicio ? '. Inicio: ' + s.inicio : '') + (s.refiere ? '. Refiere: ' + s.refiere : '') + '.';
  }
  function pintarLista() {
    var ul = $('orl-sintomas'); ul.textContent = '';
    estado.sintomas.forEach(function (s, i) {
      var li = document.createElement('li'); li.className = 'orl-sintoma';
      var txt = document.createElement('div'); txt.className = 'orl-sintoma-txt';
      var b = document.createElement('strong'); b.textContent = nombreLugar(s); txt.appendChild(b);
      if (s.inicio) { var a = document.createElement('span'); a.textContent = ' · desde: ' + s.inicio; txt.appendChild(a); }
      if (s.refiere) { var d = document.createElement('div'); d.className = 'small'; d.textContent = 'Refiere: ' + s.refiere; txt.appendChild(d); }
      li.appendChild(txt);
      if (editable) {
        var acc = document.createElement('div'); acc.className = 'orl-sintoma-acc';
        var e = document.createElement('button'); e.type = 'button'; e.className = 'btn btn-sm btn-outline-primary'; e.textContent = 'Editar'; e.setAttribute('aria-label', 'Editar síntoma: ' + nombreLugar(s));
        e.addEventListener('click', function () { cargar(i); });
        var r = document.createElement('button'); r.type = 'button'; r.className = 'btn btn-sm btn-outline-danger'; r.textContent = 'Retirar'; r.setAttribute('aria-label', 'Retirar síntoma: ' + nombreLugar(s));
        r.addEventListener('click', function () { if (window.confirm('¿Retirar este síntoma (' + nombreLugar(s) + ')?')) { estado.sintomas.splice(i, 1); if (editando === i) limpiarFormulario(); else if (editando > i) editando--; persistir(); pintar(); } });
        acc.appendChild(e); acc.appendChild(r); li.appendChild(acc);
      }
      ul.appendChild(li);
    });
    $('orl-s-vacio').hidden = estado.sintomas.length > 0;
  }
  function cargar(i) {
    var s = estado.sintomas[i]; if (!s) return;
    editando = i; elegirZona(s.zona, s.lado || ''); marcarRadio('SLado', s.lado || '');
    $('SInicio').value = s.inicio || ''; $('SRefiere').value = s.refiere || '';
    $('orl-s-agregar').textContent = 'Guardar cambios'; $('orl-s-cancelar').hidden = false; $('SInicio').focus();
  }
  $('orl-s-agregar').addEventListener('click', function () {
    if (!zona) { error('Elija una zona en la figura o en la lista «Zona» antes de agregar el síntoma.'); return; }
    var s = { zona: zona, lado: admiteLado(zona) ? valorRadio('SLado') : '', inicio: $('SInicio').value.trim(), refiere: $('SRefiere').value.trim() };
    if (editando >= 0) estado.sintomas[editando] = s;
    else { if (estado.sintomas.length >= 12) { error('Puede registrar hasta 12 síntomas.'); return; } estado.sintomas.push(s); }
    limpiarFormulario(); persistir(); pintar();
  });
  $('orl-s-cancelar').addEventListener('click', limpiarFormulario);

  // ---- resumen revisable y relato
  function textoResumen() {
    return estado.sintomas.length ? 'Síntomas referidos por el paciente:\n' + estado.sintomas.map(function (s) { return '- ' + textoSintoma(s); }).join('\n') : '';
  }
  function pintarResumen() {
    var t = textoResumen(), box = $('orl-resumen');
    box.hidden = !t; $('orl-resumen-txt').textContent = t; $('orl-resumen-msg').textContent = '';
  }
  function alRelato(texto, msgId) {
    var ta = $('Enfermedad'), msg = $(msgId); if (!ta || ta.readOnly || !texto) return;
    if (ta.value.indexOf(texto) >= 0) { msg.textContent = 'Ese texto ya está en el relato.'; return; }
    ta.value = (ta.value.trim() ? ta.value.replace(/\s+$/, '') + '\n\n' : '') + texto;
    ta.dispatchEvent(new Event('input', { bubbles: true })); ta.dispatchEvent(new Event('change', { bubbles: true }));
    msg.textContent = 'Agregado al relato; puede editarlo.';
  }
  $('orl-resumen-incorporar').addEventListener('click', function () { alRelato(textoResumen(), 'orl-resumen-msg'); });

  // ---- evolución y atención anterior
  var sel = $('orl-ref-sel');
  function refActual() { var v = sel ? +sel.value : 0; if (!v) { var a = raiz.querySelector('.orl-me-refitem'); v = a ? +a.dataset.refId : 0; } return v || 0; }
  function mostrarRef() {
    var id = refActual();
    Array.prototype.forEach.call(raiz.querySelectorAll('.orl-me-refitem'), function (a) { a.hidden = +a.dataset.refId !== id; });
  }
  if (sel) sel.addEventListener('change', function () { mostrarRef(); persistir(); });
  radios('EvEstado').forEach(function (r) { r.addEventListener('change', function () { if (r.checked) { estado.evolucion.estado = r.value; persistir(); } }); });
  $('EvNota').addEventListener('input', function () { estado.evolucion.nota = $('EvNota').value; persistir(); });
  $('orl-ev-incorporar').addEventListener('click', function () {
    var e = estado.evolucion, a = raiz.querySelector('.orl-me-refitem:not([hidden])');
    if (e.estado === 'sin' && !e.nota.trim()) { $('orl-ev-msg').textContent = 'Indique cómo va el paciente o escriba qué cambió.'; return; }
    var t = 'Evolución desde la atención' + (a ? ' del ' + a.dataset.refFecha : ' anterior') + (e.estado !== 'sin' ? ': ' + ESTADO[e.estado] + '.' : ':') + (e.nota.trim() ? ' ' + e.nota.trim() : '');
    alRelato(t, 'orl-ev-msg');
  });

  function pintar() { pintarLista(); pintarResumen(); }
  function sincronizarUi() {
    aplicarModo(); marcarRadio('EvEstado', estado.evolucion.estado); $('EvNota').value = estado.evolucion.nota;
    if (sel && estado.evolucion.refId) { var op = Array.prototype.filter.call(sel.options, function (o) { return +o.value === estado.evolucion.refId; })[0]; if (op) sel.value = op.value; }
    mostrarRef(); pintar();
  }

  // ---- figura (hombre/mujer según el paciente) y zoom
  var tres = $('orl-3d'), zoomEl = $('orl-3d-zoom'), nivel = 1;
  function figura(f) {
    if (!tres) return; tres.dataset.fig = f;
    Array.prototype.forEach.call(tres.querySelectorAll('.orl-3d-fig'), function (x) { x.hidden = x.dataset.fig !== f; });
    Array.prototype.forEach.call(tres.querySelectorAll('.orl-3d-sx'), function (b) { b.setAttribute('aria-pressed', b.dataset.fig === f ? 'true' : 'false'); });
    aplicarZoom();
  }
  function aplicarZoom() {
    if (!zoomEl) return;
    var fig = tres.querySelector('.orl-3d-fig:not([hidden])'), hot = fig && zona ? fig.querySelector('.orl-zona[data-zona="' + zona + '"]') : null;
    zoomEl.style.transformOrigin = hot ? hot.style.left + ' ' + hot.style.top : '50% 40%';
    zoomEl.style.transform = nivel === 1 ? '' : 'scale(' + nivel + ')';
    tres.classList.toggle('orl-3d-zoomed', nivel > 1);
  }
  if (tres) {
    Array.prototype.forEach.call(tres.querySelectorAll('.orl-3d-sx'), function (b) { b.addEventListener('click', function () { if (!b.disabled) figura(b.dataset.fig); }); });
    $('orl-3d-mas').addEventListener('click', function () { nivel = Math.min(2.4, Math.round((nivel + 0.4) * 10) / 10); aplicarZoom(); });
    $('orl-3d-menos').addEventListener('click', function () { nivel = Math.max(1, Math.round((nivel - 0.4) * 10) / 10); aplicarZoom(); });
    $('orl-3d-reset').addEventListener('click', function () { nivel = 1; aplicarZoom(); });
    if (selZona) selZona.addEventListener('change', aplicarZoom);
    Array.prototype.forEach.call(tres.querySelectorAll('.orl-zona'), function (g) { g.addEventListener('click', aplicarZoom); });
  }

  leer(); sincronizarUi(); resaltar();
  if (window.matchMedia && window.matchMedia('(max-width: 900px)').matches) { var d = raiz.querySelector('.orl-me-ref'); if (d) d.open = false; }   // en el celular la nota anterior queda plegada
  if (form) form.addEventListener('orl-restaurado', function () { leer(); sincronizarUi(); });
}());
