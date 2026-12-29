// Autoguardado de la atención: al salir de cada campo (y 2,5 s después de dejar de escribir) se guarda en el servidor lo que pase las validaciones.
// Si un diagnóstico no es válido (formato, catálogo, sexo/edad del paciente) se AVISA junto al campo; lo escrito no se borra, salvo el diagnóstico que no aplica al sexo o la edad del paciente.
// También queda un respaldo del borrador (para recuperar el trabajo tras un cierre inesperado del navegador).
(function () {
  var form = document.getElementById('atencion-form');
  if (!form || form.dataset.editable !== '1') return;
  if (form.dataset.orlInit) return; form.dataset.orlInit = '1';   // con la navegación mejorada de Blazor este archivo puede ejecutarse más de una vez
  var url = form.dataset.autoguardar, urlBorrador = form.dataset.borrador, intervalo = (parseInt(form.dataset.segundos, 10) || 20) * 1000;
  var token = form.querySelector('input[name="__RequestVerificationToken"]').value;
  var estado = document.getElementById('borrador-estado'), reintentar = document.getElementById('borrador-reintentar');
  function fallo(msg) { if (estado) estado.textContent = msg; if (estado) estado.classList.add('orl-guardado-error'); if (reintentar) reintentar.hidden = false; }
  function bien() { if (estado) estado.classList.remove('orl-guardado-error'); if (reintentar) reintentar.hidden = true; }
  var version = parseInt(form.dataset.version, 10) || 0, ultimo = '', timer = null, enCurso = false, pendiente = false;

  function campos() {
    var o = {};
    form.querySelectorAll('[data-draft]').forEach(function (el) {
      if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; return; }
      o[el.name] = el.value;
    });
    return o;
  }
  function avisos(lista, enviado) {
    Array.prototype.forEach.call(form.querySelectorAll('.orl-dx-aviso'), function (el) {
      var k = parseInt(el.id.replace('dx-aviso-', ''), 10), cod = document.getElementById('Dx' + k + 'Cod');
      var m = (lista || []).filter(function (a) { return a.grupo === k; })[0];
      if (!m && el.dataset.quitado && cod && !cod.value.trim()) return;   // el renglón se vació porque no aplica: el motivo sigue a la vista hasta escribir otro código
      if (m && m.noAplica && cod.value !== enviado['Dx' + k + 'Cod']) return;   // mientras se guardaba ya escribió otro código, o la pantalla ya lo quitó y dijo por qué
      delete el.dataset.quitado;
      if (m && m.noAplica) {
        var desc = document.getElementById('Dx' + k + 'Desc'), tipo = document.getElementById('Dx' + k + 'Tipo');
        cod.value = ''; if (desc) desc.value = ''; if (tipo) tipo.value = 'ImpresionDiagnostica';
        el.dataset.quitado = '1'; cod.dispatchEvent(new Event('input', { bubbles: true }));   // recalcula el principal y programa el guardado del borrador
      }
      el.textContent = m ? m.mensaje : ''; el.hidden = !m;
    });
  }
  async function guardar() {
    if (!form.isConnected) return;   // la pantalla ya cambió (navegación mejorada)
    var json = JSON.stringify(campos());
    if (json === ultimo) return;
    if (enCurso) { pendiente = true; return; }
    enCurso = true;
    try {
      var r = await fetch(url + '?v=' + (version + 1), { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'RequestVerificationToken': token }, body: json });
      if (r.ok) {
        var d = await r.json(); version++; ultimo = json; avisos(d.avisos, JSON.parse(json)); if (window.orlSvErrores) window.orlSvErrores(d.signosErrores); bien();
        var n = (d.avisos || []).length;
        if (estado) estado.textContent = (n || d.signosRechazados ? 'Guardado ' : 'Guardado automáticamente ') + new Date().toLocaleTimeString("es-CO", { timeZone: "America/Bogota" }) + (n ? ' · ' + n + ' diagnóstico(s) sin guardar: revise el aviso' : '') + (d.signosRechazados ? ' · signos vitales fuera de rango sin guardar' : '');
      } else fallo('No se pudo guardar (' + r.status + '). Lo escrito sigue aquí; use «Reintentar guardado» o «Guardar».');
    } catch (e) { fallo('Sin conexión: no se pudo guardar. Lo escrito sigue aquí; use «Reintentar guardado» cuando vuelva la conexión.'); }
    enCurso = false;
    if (pendiente) { pendiente = false; guardar(); }
  }
  if (reintentar) reintentar.addEventListener('click', function () { if (estado) { estado.textContent = 'Guardando…'; estado.classList.remove('orl-guardado-error'); } ultimo = ''; guardar(); });
  function programar() { clearTimeout(timer); timer = setTimeout(guardar, 2500); }
  form.addEventListener('input', programar);
  form.addEventListener('change', function () { clearTimeout(timer); guardar(); });          // al salir del campo
  form.addEventListener('focusout', function (e) { if (e.target && e.target.matches && e.target.matches('[data-draft]')) { clearTimeout(timer); guardar(); } });
  setInterval(guardar, intervalo);
  window.addEventListener('pagehide', function () { var json = JSON.stringify(campos()); if (json !== ultimo) fetch(url + '?v=' + (version + 1), { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'RequestVerificationToken': token }, body: json }); });

  // Recuperación: si el borrador guardado es más reciente que lo último guardado en la atención, se ofrece restaurarlo (nunca se aplica solo).
  fetch(urlBorrador, { credentials: 'same-origin' }).then(function (r) { return r.status === 200 ? r.json() : null; }).then(function (d) {
    if (!d) return;
    version = Math.max(version, d.version);
    var modificado = form.dataset.modificado ? Date.parse(form.dataset.modificado + 'Z') : 0;
    var contenido = JSON.parse(d.contenido);
    var actual = JSON.stringify(campos());
    ultimo = actual;
    if (Date.parse(d.guardadoUtc) <= modificado || JSON.stringify(contenido) === actual) return;
    var banner = document.getElementById('borrador-recuperar'); if (!banner) return;
    banner.hidden = false;
    document.getElementById('borrador-restaurar').addEventListener('click', function () {
      form.querySelectorAll('[data-draft]').forEach(function (el) {
        if (contenido[el.name] === undefined) return;
        if (el.id === 'GenConciencia' && contenido[el.name] && !Array.prototype.some.call(el.options, function (o) { return o.value === contenido[el.name]; })) el.add(new Option(contenido[el.name], contenido[el.name]));   // texto libre de borradores anteriores
        if (el.type === 'radio') el.checked = el.value === contenido[el.name]; else el.value = contenido[el.name];
      });
      form.dispatchEvent(new Event('orl-restaurado'));
      banner.hidden = true; guardar();
    });
  }).catch(function () { });
})();

// El índice resalta la sección visible: al hacer clic, al desplazarse y con el historial (Blazor intercepta los enlaces internos y no siempre dispara «hashchange»).
(function () {
  var indice = document.getElementById('consulta-secciones');
  if (!indice) return;
  if (indice.dataset.orlInit) return; indice.dataset.orlInit = '1';
  var enlaces = Array.from(indice.querySelectorAll('a')).filter(function (a) { return a.hash; });   // «Medicamentos y órdenes» abre otra pantalla: no es una sección de esta página
  var secciones = enlaces.map(function (a) { return a.hash ? document.getElementById(a.hash.slice(1)) : null; });
  // El encabezado del paciente queda fijo arriba: el índice y las herramientas se colocan justo debajo de él (nunca tapados).
  var raiz = document.documentElement, encabezado = document.querySelector('.orl-at-head'), bajo = 0;
  function medir() {
    if (!encabezado || !indice.isConnected) return;
    var cs = getComputedStyle(encabezado);
    bajo = cs.position === 'sticky' ? Math.round(parseFloat(cs.top) + encabezado.offsetHeight + 12) : 0;
    if (bajo) raiz.style.setProperty('--orl-at-bajo', bajo + 'px'); else raiz.style.removeProperty('--orl-at-bajo');
  }
  medir(); window.addEventListener('resize', medir); window.addEventListener('load', medir);
  if (window.ResizeObserver && encabezado) new ResizeObserver(medir).observe(encabezado);
  function marcar(i) {
    enlaces.forEach(function (a, k) { if (k === i) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
    var nombre = enlaces[i] ? enlaces[i].textContent.trim() : '';
    Array.prototype.forEach.call(document.querySelectorAll('.js-seccion-actual strong'), function (e) { if (e.textContent !== nombre) e.textContent = nombre; });
    navegar(i);
  }
  // «Atrás» y «Siguiente» recorren las secciones en el orden del menú; en la primera se inhabilita «Atrás» y en la última «Siguiente».
  function nombreDe(a) { var c = a.cloneNode(true); Array.prototype.forEach.call(c.querySelectorAll('.orl-sec-marca, .visually-hidden, .orl-sec-n'), function (x) { x.remove(); }); return c.textContent.trim(); }
  function navegar(i) {
    [['orl-sec-atras', i - 1], ['orl-sec-siguiente', i + 1]].forEach(function (x) {
      var b = document.getElementById(x[0]), a = enlaces[x[1]]; if (!b) return;
      b.disabled = !a; b.title = a ? 'Ir a: ' + nombreDe(a) : '';
    });
  }
  function mover(d) {
    var i = enlaces.findIndex(function (a) { return a.getAttribute('aria-current') === 'location'; }) + d;
    if (enlaces[i]) enlaces[i].click();
  }
  // Una sección a la vez (mejora progresiva: sin JavaScript se ven todas). Todas siguen dentro del mismo formulario.
  var formUna = document.getElementById('atencion-form');
  var una = !!formUna && secciones.every(function (s) { return s; });
  if (una) {
    formUna.classList.add('orl-una');
    var nav = document.getElementById('orl-sec-nav');
    if (nav) {
      nav.hidden = false;
      document.getElementById('orl-sec-atras').addEventListener('click', function () { mover(-1); });
      document.getElementById('orl-sec-siguiente').addEventListener('click', function () { mover(1); });
    }
  }
  function mostrar(i) {
    if (!una || i < 0) return;
    secciones.forEach(function (s, k) { s.hidden = k !== i; });
    window.orlUnaId = secciones[i].id;
    marcar(i);
  }
  // Blazor puede reutilizar los elementos y quitar «hidden» y la clase al aplicar el HTML nuevo: se vuelve a aplicar la sección actual.
  if (una && !window.orlUnaEscucha) {
    var intentos = 0, t = setInterval(function () {
      if (window.Blazor && Blazor.addEventListener) {
        clearInterval(t); window.orlUnaEscucha = true;
        Blazor.addEventListener('enhancednavigationend', function () {
          var f = document.getElementById('atencion-form'), ind = document.getElementById('consulta-secciones');
          if (!f || !ind || !window.orlUnaId) return;
          f.classList.add('orl-una');
          var ids = Array.from(ind.querySelectorAll('a')).filter(function (a) { return a.hash; }).map(function (a) { return a.hash.slice(1); });
          var k = ids.indexOf(window.orlUnaId); if (k < 0) k = 0;
          ids.forEach(function (id, j) { var e = document.getElementById(id); if (e) e.hidden = j !== k; });
          Array.from(ind.querySelectorAll('a')).filter(function (a) { return a.hash; }).forEach(function (a, j) { if (j === k) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
        });
      } else if (++intentos > 100) clearInterval(t);
    }, 200);
  }
  window.orlMostrarSeccion = function (id) {
    var k = secciones.findIndex(function (s) { return s && (s === document.getElementById(id) || s.contains(document.getElementById(id))); });
    if (k >= 0) mostrar(k);
  };
  function porDesplazamiento() {
    if (una || !indice.isConnected) return;
    var se = document.scrollingElement || document.documentElement;
    var alFinal = window.innerHeight + se.scrollTop >= se.scrollHeight - 8;      // al final de la página las últimas secciones nunca llegan arriba
    var corte = Math.max(window.innerHeight * (alFinal ? 0.75 : 0.3), bajo + 40), mejor = 0;
    secciones.forEach(function (s, k) { if (s && s.getBoundingClientRect().top <= corte) mejor = k; });
    marcar(mejor);
  }
  enlaces.forEach(function (a, k) {
    a.addEventListener('click', function (e) {
      if (!una) { marcar(k); return; }
      e.preventDefault(); e.stopPropagation(); mostrar(k);
      try { history.replaceState(history.state, '', window.location.pathname + window.location.search + a.hash); } catch (x) { }
      window.scrollTo({ top: 0, behavior: 'instant' });
    }, true);
  });
  var espera = null;
  window.addEventListener('scroll', function () { if (espera) return; espera = requestAnimationFrame(function () { espera = null; porDesplazamiento(); }); }, { passive: true, capture: true });   // sigue el desplazamiento mientras se mueve, no cuando se detiene
  window.addEventListener('hashchange', function () { var k = enlaces.findIndex(function (a) { return a.hash === window.location.hash; }); if (k >= 0) mostrar(k); });
  // Al guardar (o agregar una alergia, finalizar…) la página se vuelve a cargar: se recuerda la sección y su posición en pantalla para dejar al usuario donde estaba.
  var KEY = 'orl-at-pos:', formAt = document.getElementById('atencion-form');
  // también al agregar/quitar medicamentos u órdenes (formulario del panel de tratamiento, que está fuera de «atencion-form»)
  document.addEventListener('submit', function (e) {
    var f = e.target; if (!f || !(f === formAt || (f.closest && f.closest('#sec-tratamiento, #sec-adjuntos, #sec-consentimientos')))) return;
    var i = enlaces.findIndex(function (a) { return a.getAttribute('aria-current') === 'location'; });
    var s = i >= 0 ? secciones[i] : null;
    if (!s) return;
    window.name = KEY + JSON.stringify({ p: window.location.pathname, id: s.id, t: Math.round(s.getBoundingClientRect().top) });   // window.name sobrevive a la recarga de la pestaña sin usar almacenamiento
  });
  var guardada = null;
  if (window.name.indexOf(KEY) === 0) { try { guardada = JSON.parse(window.name.slice(KEY.length)); } catch (e) { } window.name = ''; }
  var inicial = enlaces.findIndex(function (a) { return a.hash === window.location.hash; });
  if (una) {
    var gi = guardada && guardada.p === window.location.pathname && !window.location.hash ? secciones.findIndex(function (s) { return s.id === guardada.id; }) : -1;
    var pf = document.getElementById('orl-faltan'), pi = pf ? secciones.findIndex(function (s) { return s.id === pf.dataset.primera; }) : -1;
    var ui = window.orlUnaId ? secciones.findIndex(function (s) { return s.id === window.orlUnaId; }) : -1;
    mostrar(inicial >= 0 ? inicial : pi >= 0 ? pi : gi >= 0 ? gi : ui >= 0 ? ui : 0);
  } else if (guardada && guardada.p === window.location.pathname && !window.location.hash) {
    var destino = document.getElementById(guardada.id);
    if (destino) {
      var ir = function () { window.scrollTo({ top: window.scrollY + destino.getBoundingClientRect().top - guardada.t, behavior: 'instant' }); porDesplazamiento(); };
      ir(); window.addEventListener('load', ir, { once: true });
    } else porDesplazamiento();
  } else if (inicial >= 0) marcar(inicial); else porDesplazamiento();
}());


// Signos vitales: un valor imposible (error de digitación) NO se acepta y se explica junto al campo; un valor posible pero alterado se resalta y se avisa arriba.
// Los límites vienen de la página (los mismos que valida el servidor). Los avisos son de referencia: la valoración clínica es del profesional.
(function () {
  var form = document.getElementById('atencion-form'), caja = document.getElementById('sv-alertas');
  if (!form || !caja || form.dataset.orlSv) return; form.dataset.orlSv = '1';
  var campos = Array.prototype.slice.call(form.querySelectorAll('input[data-sv]'));
  var porNombre = {}; campos.forEach(function (c) { porNombre[c.name] = c; });
  var edadTxt = document.getElementById('sec-signos').dataset.edad, edad = edadTxt === '' ? null : parseInt(edadTxt, 10);
  function num(c) { var t = (c.value || '').trim().replace(',', '.'); return t === '' ? null : (/^\d+(\.\d+)?$/.test(t) ? parseFloat(t) : NaN); }
  function msg(c) { return document.getElementById('sv-msg-' + c.name); }
  function poner(c, texto) {
    var m = msg(c); c.classList.toggle('is-invalid', !!texto); c.setAttribute('aria-invalid', texto ? 'true' : 'false');
    if (m) { m.textContent = texto ? '\u26A0 ' + texto : ''; m.hidden = !texto; }
  }
  function error(c) {
    var v = num(c); if (v === null) return '';
    var et = c.dataset.etq, min = parseFloat(c.dataset.min), max = parseFloat(c.dataset.max), dec = parseInt(c.dataset.dec, 10);
    if (isNaN(v)) return et + ': escriba solo n\u00FAmeros.';
    if (v < min || v > max) return et + ': ' + v + ' no es posible. Debe estar entre ' + min + ' y ' + max + ' ' + c.dataset.unidad + '. Revise el dato.';
    var t = (c.value || '').trim().replace(',', '.'), d = t.indexOf('.') >= 0 ? t.length - t.indexOf('.') - 1 : 0;
    if (d > dec) return et + ': use m\u00E1ximo ' + dec + ' decimal(es).';
    return '';
  }
  function validar() {
    var primero = null;
    campos.forEach(function (c) { var e = error(c); poner(c, e); if (e && !primero) primero = c; });
    var pas = porNombre.PAS, pad = porNombre.PAD;
    if (pas && pad && !error(pas) && !error(pad) && num(pas) !== null && num(pad) !== null && num(pad) >= num(pas)) {
      poner(pad, 'PA diast\u00F3lica: debe ser menor que la sist\u00F3lica. Revise los dos valores.'); primero = primero || pad;
    }
    return primero;
  }
  // Valores posibles pero fuera de lo habitual (referencia general de adultos; en menores solo los que no dependen de la edad).
  function alertas() {
    var a = [], adulto = edad !== null && edad >= 18;
    function v(n) { var c = porNombre[n]; if (!c || error(c)) return null; return num(c); }
    function add(n, nivel, t) { a.push({ n: n, nivel: nivel, t: t }); }
    var pas = v('PAS'), pad = v('PAD'), fc = v('FC'), fr = v('FR'), t = v('Temp'), sat = v('Sat');
    if (adulto) {
      if (pas !== null && pad !== null && pas > pad) { /* ambos válidos */ }
      if ((pas !== null && pas >= 180) || (pad !== null && pad >= 120)) add('PAS', 'critico', 'Presi\u00F3n arterial muy elevada (' + (pas || '?') + '/' + (pad || '?') + ' mmHg)');
      else if ((pas !== null && pas >= 140) || (pad !== null && pad >= 90)) add('PAS', 'alterado', 'Presi\u00F3n arterial elevada (' + (pas || '?') + '/' + (pad || '?') + ' mmHg)');
      else if ((pas !== null && pas < 70) || (pad !== null && pad < 40)) add('PAS', 'critico', 'Presi\u00F3n arterial muy baja (' + (pas || '?') + '/' + (pad || '?') + ' mmHg)');
      else if ((pas !== null && pas < 90) || (pad !== null && pad < 60)) add('PAS', 'alterado', 'Presi\u00F3n arterial baja (' + (pas || '?') + '/' + (pad || '?') + ' mmHg)');
      if (fc !== null) { if (fc > 130 || fc < 40) add('FC', 'critico', 'Frecuencia card\u00EDaca muy alterada (' + fc + ' lpm)'); else if (fc > 100) add('FC', 'alterado', 'Frecuencia card\u00EDaca alta (' + fc + ' lpm)'); else if (fc < 60) add('FC', 'alterado', 'Frecuencia card\u00EDaca baja (' + fc + ' lpm)'); }
      if (fr !== null) { if (fr > 30 || fr < 8) add('FR', 'critico', 'Frecuencia respiratoria muy alterada (' + fr + ' rpm)'); else if (fr > 20) add('FR', 'alterado', 'Frecuencia respiratoria alta (' + fr + ' rpm)'); else if (fr < 12) add('FR', 'alterado', 'Frecuencia respiratoria baja (' + fr + ' rpm)'); }
    }
    if (t !== null) { if (t >= 39.5 || t < 35) add('Temp', 'critico', 'Temperatura muy alterada (' + t + ' \u00B0C)'); else if (t >= 38) add('Temp', 'alterado', 'Fiebre (' + t + ' \u00B0C)'); else if (t < 35.5) add('Temp', 'alterado', 'Temperatura baja (' + t + ' \u00B0C)'); }
    if (sat !== null) { if (sat < 90) add('Sat', 'critico', 'Saturaci\u00F3n de ox\u00EDgeno muy baja (' + sat + ' %)'); else if (sat < 95) add('Sat', 'alterado', 'Saturaci\u00F3n de ox\u00EDgeno baja (' + sat + ' %)'); }
    return a;
  }
  function pintar() {
    campos.forEach(function (c) { c.classList.remove('orl-sv-alterado', 'orl-sv-critico'); });
    var a = alertas();
    a.forEach(function (x) {
      var c = porNombre[x.n]; if (c) c.classList.add(x.nivel === 'critico' ? 'orl-sv-critico' : 'orl-sv-alterado');
      if (x.n === 'PAS' && porNombre.PAD) porNombre.PAD.classList.add(x.nivel === 'critico' ? 'orl-sv-critico' : 'orl-sv-alterado');
    });
    caja.textContent = '';
    if (!a.length) { caja.hidden = true; caja.className = 'orl-sv-alertas'; return; }
    var critico = a.some(function (x) { return x.nivel === 'critico'; });
    caja.className = 'orl-sv-alertas ' + (critico ? 'orl-sv-alertas-critico' : 'orl-sv-alertas-alterado');
    var h = document.createElement('strong'); h.textContent = (critico ? '\u26A0 Signos vitales muy alterados' : '\u26A0 Signos vitales alterados') + ' \u2014 revise al paciente:'; caja.appendChild(h);
    var ul = document.createElement('ul'); a.forEach(function (x) { var li = document.createElement('li'); li.textContent = x.t; ul.appendChild(li); }); caja.appendChild(ul);
    var n = document.createElement('small'); n.textContent = 'Referencia general' + (edad !== null && edad < 18 ? ' (paciente menor de edad: la presi\u00F3n, frecuencia card\u00EDaca y respiratoria no se eval\u00FAan aqu\u00ED; use la referencia por edad)' : ' de adultos') + '. La valoraci\u00F3n cl\u00EDnica es del profesional.'; caja.appendChild(n);
    caja.hidden = false;
  }
  campos.forEach(function (c) {
    c.addEventListener('input', function () { var l = c.value.replace(/[^0-9.,]/g, ''); if (l !== c.value) c.value = l; poner(c, error(c)); validar(); pintar(); });
    c.addEventListener('blur', function () { validar(); pintar(); });
  });
  form.addEventListener('submit', function (e) {
    var p = validar(); pintar();
    if (p) { e.preventDefault(); e.stopImmediatePropagation(); if (window.orlMostrarSeccion) window.orlMostrarSeccion('sec-signos'); p.scrollIntoView({ block: 'center' }); p.focus(); }
  }, true);
  window.orlSvErrores = function (errs) {
    if (!errs) return;
    campos.forEach(function (c) { if (errs[c.name] && !c.classList.contains('is-invalid')) poner(c, errs[c.name]); });
  };
  validar(); pintar();
}());


// Plantillas de la atención: cada tipo tiene una lista (código — nombre) configurada por la clínica. Al elegir una se carga su contenido; si el campo ya tiene texto, se pregunta antes de agregarla al final.
(function () {
  var form = document.getElementById('atencion-form');
  if (!form || form.dataset.orlPlantilla) return; form.dataset.orlPlantilla = '1';
  form.addEventListener('change', function (e) {
    var sel = e.target && e.target.closest && e.target.closest('.orl-plantilla-sel'); if (!sel || !sel.value) return;
    var op = sel.options[sel.selectedIndex], txt = op.getAttribute('data-texto'), t = document.getElementById(sel.dataset.destino);
    sel.selectedIndex = 0;
    if (!t || !txt || t.readOnly) return;
    if (t.value.trim()) { if (!window.confirm('El campo ya tiene texto. \u00BFAgregar la plantilla al final?')) return; t.value = t.value.replace(/\s+$/, '') + '\n\n' + txt; }
    else t.value = txt;
    t.dispatchEvent(new Event('input', { bubbles: true })); t.dispatchEvent(new Event('change', { bubbles: true }));
    t.focus(); t.setSelectionRange(t.value.length, t.value.length);
  });
}());


// Más de tres diagnósticos: «Agregar otro diagnóstico» muestra la siguiente fila (las filas ocultas siguen dentro del formulario, vacías).
(function () {
  var b = document.getElementById('dx-agregar');
  if (!b || b.dataset.orlInit) return; b.dataset.orlInit = '1';
  function actualizar() { b.hidden = !document.querySelector('[data-dx-fila][hidden]'); }
  // Principal: el que marque el médico; mientras no marque ninguno (o si el marcado queda vacío), el primero con código. Los demás son relacionados.
  function filas() {
    return Array.prototype.map.call(document.querySelectorAll('[data-dx-fila]'), function (f) {
      var c = f.querySelector('input[data-cie10="cod"]');
      return { radio: f.querySelector('input[name="DxPrincipal"]'), rol: f.querySelector('[data-dx-rol]'), lleno: !!c && c.value.trim() !== '' };
    }).filter(function (x) { return x.radio && x.rol; });
  }
  function primeraLlena(fs) { return fs.filter(function (x) { return x.lleno; })[0] || fs[0]; }
  var elegido = false;
  function roles() {
    var fs = filas(), marcada = fs.filter(function (x) { return x.radio.checked; })[0];
    if (!marcada || !marcada.lleno) elegido = false;
    var principal = elegido ? marcada : primeraLlena(fs);
    fs.forEach(function (x) {
      var es = x === principal; x.radio.checked = es; x.radio.disabled = !x.lleno && !es;   // un renglón vacío no puede ser el principal
      x.rol.textContent = es ? 'Principal' : 'Relacionado'; x.rol.parentNode.classList.toggle('orl-dx-rol-principal', es);
    });
  }
  (function () { var fs = filas(), m = fs.filter(function (x) { return x.radio.checked; })[0]; elegido = !!m && m !== primeraLlena(fs); roles(); })();
  document.addEventListener('change', function (e) { if (e.target && e.target.name === 'DxPrincipal') { elegido = true; roles(); } }, true);   // antes de que el formulario guarde
  document.getElementById('atencion-form').addEventListener('orl-restaurado', function () {
    renglones().forEach(function (f) { if (campo(f, 'Cod').value.trim()) f.hidden = false; });
    elegido = true; roles(); actualizar();
  });
  document.addEventListener('input', function (e) { if (e.target && e.target.matches && e.target.matches('input[data-cie10="cod"]')) roles(); });
  document.addEventListener('change', function (e) { if (e.target && e.target.matches && e.target.matches('input[data-cie10="cod"]')) roles(); });
  b.addEventListener('click', function () {
    var f = document.querySelector('[data-dx-fila][hidden]'); if (!f) return;
    f.hidden = false; var c = f.querySelector('input[data-cie10="cod"]'); if (c) c.focus(); actualizar();
  });
  // «✕»: quita el diagnóstico; los de abajo suben un renglón y el último renglón se oculta. Si era el principal, pasa a serlo el primero que quede.
  function renglones() { return Array.prototype.slice.call(document.querySelectorAll('[data-dx-fila]')); }
  function campo(f, c) { return document.getElementById('Dx' + f.getAttribute('data-dx-fila') + c); }
  document.getElementById('atencion-form').addEventListener('click', function (e) {
    var q = e.target.closest && e.target.closest('[data-dx-quitar]'); if (!q) return;
    var fs = renglones(), i = fs.indexOf(q.closest('[data-dx-fila]')), marcado = -1;
    fs.forEach(function (f, n) { if (f.querySelector('input[name="DxPrincipal"]').checked) marcado = n; });
    for (var n = i; n < fs.length; n++) {
      var sig = fs[n + 1], av = fs[n].querySelector('.orl-dx-aviso'), avSig = sig && sig.querySelector('.orl-dx-aviso');
      campo(fs[n], 'Cod').value = sig ? campo(sig, 'Cod').value : ''; campo(fs[n], 'Desc').value = sig ? campo(sig, 'Desc').value : '';
      campo(fs[n], 'Tipo').value = sig ? campo(sig, 'Tipo').value : 'ImpresionDiagnostica';
      av.textContent = avSig ? avSig.textContent : ''; av.hidden = avSig ? avSig.hidden : true;
      if (avSig && avSig.dataset.quitado) av.dataset.quitado = '1'; else delete av.dataset.quitado;
    }
    if (marcado === i) elegido = false;
    else if (marcado > i) fs[marcado - 1].querySelector('input[name="DxPrincipal"]').checked = true;
    var visibles = fs.filter(function (f) { return !f.hidden; }); if (visibles.length > 1) visibles[visibles.length - 1].hidden = true;
    roles(); actualizar();
    campo(fs[0], 'Tipo').dispatchEvent(new Event('change', { bubbles: true }));   // guarda enseguida
    (fs[i].hidden ? b : campo(fs[i], 'Cod')).focus();
  });
  actualizar();
}());

// Texto clínico: lo escrito en MAYÚSCULAS se pasa a minúsculas (con inicial de oración) al salir del campo, y el navegador subraya los errores de escritura (spellcheck en español).
(function () {
  var campos = document.querySelectorAll('textarea[data-texto-clinico]');
  if (!campos.length || campos[0].dataset.orlMin) return; campos[0].dataset.orlMin = '1';
  function enMinusculas(t) {
    var letras = t.replace(/[^A-Za-zÀ-ÿ]/g, ''); if (letras.length < 6) return t;
    var mayus = letras.replace(/[^A-ZÁÉÍÓÚÑÜ]/g, '').length;
    if (mayus / letras.length < 0.6) return t;   // ya está en minúsculas o mixto: no se toca
    return t.toLowerCase().replace(/(^|[.!?]\s+|\n\s*[-•]?\s*)([a-záéíóúñ])/g, function (m, a, b) { return a + b.toUpperCase(); });
  }
  Array.prototype.forEach.call(campos, function (t) {
    t.addEventListener('blur', function () {
      if (t.readOnly) return; var n = enMinusculas(t.value);
      if (n !== t.value) { t.value = n; t.dispatchEvent(new Event('input', { bubbles: true })); t.dispatchEvent(new Event('change', { bubbles: true })); }
    });
  });
}());


// Propuesta de plan de manejo a partir del motivo de consulta y la enfermedad actual. Es una guía general (sin dosis): el profesional la revisa, la ajusta y decide.
(function () {
  var b = document.getElementById('plan-proponer');
  if (!b || b.dataset.orlProp) return; b.dataset.orlProp = '1';
  var FIN = 'Seguimiento: control según evolución; consultar antes si hay empeoramiento.';
  var reglas = [
    { k: /otitis externa|dolor al (tocar|jalar)|picaz[oó]n.*o[ií]do|oto?rrea/, p: 'Tratamiento farmacológico:\n- Gotas óticas tópicas (antibiótico ± corticoide), según criterio médico.\n- Analgésico si hay dolor.\nTratamiento no farmacológico:\n- Mantener el oído seco; no introducir objetos.\nÓrdenes y ayudas diagnósticas:\n- Cultivo de secreción si no mejora.\nRemisiones:\n- Control ORL si no hay mejoría en 48-72 h.' },
    { k: /otitis|otalgia|dolor de o[ií]do|dolor de oido|o[ií]do tapado con dolor/, p: 'Tratamiento farmacológico:\n- Analgésico/antiinflamatorio para el dolor y la fiebre.\n- Antibiótico solo si se confirma otitis media aguda bacteriana, según criterio médico.\nTratamiento no farmacológico:\n- Evitar la entrada de agua al oído; calor local seco.\nÓrdenes y ayudas diagnósticas:\n- Audiometría/impedanciometría si hay hipoacusia o otitis recurrente.\nRemisiones:\n- Control ORL si persiste a las 72 h o hay secreción.' },
    { k: /faringitis|amigdal|dolor de garganta|odinofagia|garganta/, p: 'Tratamiento farmacológico:\n- Analgésico/antiinflamatorio; antibiótico solo si hay criterios de infección bacteriana (p. ej. prueba rápida o cultivo positivo).\nTratamiento no farmacológico:\n- Hidratación, líquidos tibios, reposo de voz.\nÓrdenes y ayudas diagnósticas:\n- Prueba rápida/cultivo faríngeo si se sospecha estreptococo.\nRemisiones:\n- Valoración por ORL si son episodios recurrentes (criterios de amigdalectomía).' },
    { k: /sinusitis|rinosinusitis|dolor facial|secreci[oó]n nasal espesa|cefalea frontal/, p: 'Tratamiento farmacológico:\n- Lavados nasales con solución salina; corticoide nasal.\n- Analgésico; antibiótico solo si hay criterios (síntomas > 10 días o empeoramiento), según criterio médico.\nTratamiento no farmacológico:\n- Hidratación, evitar irritantes.\nÓrdenes y ayudas diagnósticas:\n- TAC de senos paranasales si es recurrente o crónica; nasofibroscopía.\nRemisiones:\n- ORL si es crónica o con complicaciones.' },
    { k: /rinitis|alergia|estornud|congesti[oó]n nasal|obstrucci[oó]n nasal|prurito nasal|goteo nasal/, p: 'Tratamiento farmacológico:\n- Corticoide nasal; antihistamínico oral según criterio médico.\nTratamiento no farmacológico:\n- Lavados nasales salinos; control ambiental (polvo, ácaros, mascotas).\nÓrdenes y ayudas diagnósticas:\n- Pruebas de alergia si es persistente; nasofibroscopía si hay obstrucción.\nRemisiones:\n- ORL/alergología si no responde al manejo.' },
    { k: /epistaxis|sangrado nasal|sangra la nariz|sangrado por la nariz/, p: 'Tratamiento farmacológico:\n- Pomada/gel nasal humectante; valorar vasoconstrictor tópico o cauterización según hallazgos.\nTratamiento no farmacológico:\n- Compresión de las alas nasales 10-15 min, cabeza inclinada hacia adelante; evitar soplar o manipular la nariz.\nÓrdenes y ayudas diagnósticas:\n- Tensión arterial; hemograma y coagulación si es recurrente o abundante.\nRemisiones:\n- Urgencias/ORL si el sangrado no cede o es posterior.' },
    { k: /v[eé]rtigo|mareo|vahido|inestabilidad/, p: 'Tratamiento farmacológico:\n- Sintomático (antiemético/supresor vestibular de corta duración) según criterio médico.\nTratamiento no farmacológico:\n- Maniobras de reposición si se confirma VPPB; ejercicios vestibulares; evitar conducir durante las crisis.\nÓrdenes y ayudas diagnósticas:\n- Audiometría; pruebas vestibulares; valorar neuroimagen si hay signos neurológicos.\nRemisiones:\n- ORL/otoneurología si es recurrente o persistente.' },
    { k: /hipoacusia|sordera|p[eé]rdida auditiva|no oye|disminuci[oó]n de la audici[oó]n|oye mal/, p: 'Tratamiento farmacológico:\n- Según la causa; si es súbita, valorar corticoide de manera urgente.\nTratamiento no farmacológico:\n- Protección auditiva ante ruido.\nÓrdenes y ayudas diagnósticas:\n- Audiometría tonal y logoaudiometría; impedanciometría.\nRemisiones:\n- Evaluación de ayudas auditivas / ORL; urgente si la pérdida es súbita.' },
    { k: /tinnitus|zumbido|pitido/, p: 'Tratamiento farmacológico:\n- Según causa; evitar ototoxicos.\nTratamiento no farmacológico:\n- Enriquecimiento sonoro, higiene del sueño, manejo del estrés.\nÓrdenes y ayudas diagnósticas:\n- Audiometría; valorar resonancia si es unilateral o pulsátil.\nRemisiones:\n- ORL/audiología.' },
    { k: /cerumen|tap[oó]n|o[ií]do tapado/, p: 'Tratamiento farmacológico:\n- Ceruolítico tópico.\nTratamiento no farmacológico:\n- Lavado o extracción instrumental del tapón en consulta; no usar copitos.\nÓrdenes y ayudas diagnósticas:\n- Otoscopia posterior al lavado.\nRemisiones:\n- Control si persiste la hipoacusia.' },
    { k: /disfon|ronquera|afon|voz ronca|cambio de voz/, p: 'Tratamiento farmacológico:\n- Según causa (reflujo, infección, alergia).\nTratamiento no farmacológico:\n- Reposo de voz, hidratación, evitar irritantes (cigarrillo).\nÓrdenes y ayudas diagnósticas:\n- Laringoscopia/nasofibroscopía si dura más de 3 semanas.\nRemisiones:\n- ORL/fonoaudiología.' },
    { k: /ronquido|apnea|roncar/, p: 'Tratamiento farmacológico:\n- Tratar la obstrucción nasal si existe.\nTratamiento no farmacológico:\n- Higiene del sueño, control de peso, posición lateral.\nÓrdenes y ayudas diagnósticas:\n- Polisomnografía; nasofibroscopía.\nRemisiones:\n- Medicina del sueño / ORL.' },
    { k: /cuerpo extra[nñ]o/, p: 'Tratamiento farmacológico:\n- Según hallazgos tras la extracción.\nTratamiento no farmacológico:\n- Extracción bajo visión directa en consulta.\nÓrdenes y ayudas diagnósticas:\n- Otoscopia/rinoscopia de control.\nRemisiones:\n- Urgencias/ORL si no se logra extraer o es una pila.' },
    { k: /desviaci[oó]n septal|septum|tabique|cornetes|p[oó]lipos? nasal/, p: 'Tratamiento farmacológico:\n- Corticoide nasal y lavados salinos.\nTratamiento no farmacológico:\n- Medidas ambientales.\nÓrdenes y ayudas diagnósticas:\n- Nasofibroscopía; TAC de senos si se valora cirugía.\nRemisiones:\n- ORL para valoración quirúrgica si no hay mejoría.' }
  ];
  var nota = document.createElement('span'); nota.className = 'small text-muted ms-2'; b.parentNode.insertBefore(nota, b.nextSibling);
  b.addEventListener('click', function () {
    var plan = document.getElementById('Plan'); if (!plan || plan.readOnly) return;
    var txt = ((document.getElementById('Motivo') || {}).value || '') + ' ' + ((document.getElementById('Enfermedad') || {}).value || '');
    txt = txt.toLowerCase();
    var r = reglas.filter(function (x) { return x.k.test(txt); })[0];
    if (!txt.trim()) { nota.textContent = 'Escriba primero el motivo de consulta.'; return; }
    if (!r) { nota.textContent = 'No hay una propuesta para este motivo: use «Cargar plantilla» o escriba el plan.'; return; }
    var propuesta = r.p + '\n' + FIN;
    if (plan.value.trim()) { if (!window.confirm('El plan ya tiene texto. ¿Agregar la propuesta al final?')) return; plan.value = plan.value.replace(/\s+$/, '') + '\n\n' + propuesta; } else plan.value = propuesta;
    plan.dispatchEvent(new Event('input', { bubbles: true })); plan.dispatchEvent(new Event('change', { bubbles: true }));
    nota.textContent = 'Propuesta general sin dosis: revísela y ajústela según su criterio clínico.'; plan.focus();
  });
}());


// Cuadros de texto largos (análisis, plan, recomendaciones, seguimiento): crecen según el texto para verlo completo; se pueden seguir editando y ampliando a mano.
(function () {
  var campos = document.querySelectorAll('textarea[data-autoalto]');
  if (!campos.length) return;
  function ajustar(t) { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 4, Math.max(window.innerHeight * 0.9, 300)) + 'px'; }
  Array.prototype.forEach.call(campos, function (t) {
    if (t.dataset.orlAuto) return; t.dataset.orlAuto = '1';
    t.addEventListener('input', function () { ajustar(t); });
    t.addEventListener('change', function () { ajustar(t); });
    ajustar(t);
  });
  window.addEventListener('resize', function () { Array.prototype.forEach.call(campos, ajustar); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) Array.prototype.forEach.call(campos, ajustar); });
}());

// Duración de la consulta en curso: se actualiza cada 30 s sin recargar la página
(function () {
  var el = document.getElementById('orl-duracion');
  if (!el || el.getAttribute('data-fija') === '1') return;
  var ini = Date.parse(el.getAttribute('data-inicio'));
  if (isNaN(ini)) return;
  function pintar() {
    var m = Math.max(0, Math.floor((Date.now() - ini) / 60000));
    el.textContent = m >= 60 ? Math.floor(m / 60) + ' h ' + ('0' + (m % 60)).slice(-2) + ' min' : m + ' min';
  }
  pintar(); setInterval(pintar, 30000);
})();
