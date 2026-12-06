// Autoguardado de la atención: al salir de cada campo (y 2,5 s después de dejar de escribir) se guarda en el servidor lo que pase las validaciones.
// Si un diagnóstico no es válido (formato, catálogo, sexo/edad del paciente) se AVISA junto al campo; lo escrito NUNCA se borra de la pantalla.
// También queda un respaldo del borrador (para recuperar el trabajo tras un cierre inesperado del navegador).
(function () {
  var form = document.getElementById('atencion-form');
  if (!form || form.dataset.editable !== '1') return;
  var url = form.dataset.autoguardar, urlBorrador = form.dataset.borrador, intervalo = (parseInt(form.dataset.segundos, 10) || 20) * 1000;
  var token = form.querySelector('input[name="__RequestVerificationToken"]').value;
  var estado = document.getElementById('borrador-estado');
  var version = parseInt(form.dataset.version, 10) || 0, ultimo = '', timer = null, enCurso = false, pendiente = false;

  function campos() {
    var o = {};
    form.querySelectorAll('[data-draft]').forEach(function (el) {
      if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; return; }
      o[el.name] = el.value;
    });
    return o;
  }
  function avisos(lista) {
    [1, 2, 3].forEach(function (k) {
      var el = document.getElementById('dx-aviso-' + k); if (!el) return;
      var m = (lista || []).filter(function (a) { return a.grupo === k; })[0];
      el.textContent = m ? m.mensaje : ''; el.hidden = !m;
    });
  }
  async function guardar() {
    var json = JSON.stringify(campos());
    if (json === ultimo) return;
    if (enCurso) { pendiente = true; return; }
    enCurso = true;
    try {
      var r = await fetch(url + '?v=' + (version + 1), { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'RequestVerificationToken': token }, body: json });
      if (r.ok) {
        var d = await r.json(); version++; ultimo = json; avisos(d.avisos);
        var n = (d.avisos || []).length;
        if (estado) estado.textContent = (n || d.signosRechazados ? 'Guardado ' : 'Guardado automáticamente ') + new Date().toLocaleTimeString() + (n ? ' · ' + n + ' diagnóstico(s) sin guardar: revise el aviso' : '') + (d.signosRechazados ? ' · signos vitales fuera de rango sin guardar' : '');
      } else if (estado) estado.textContent = 'No se pudo guardar (' + r.status + '). Lo escrito sigue aquí; use «Guardar».';
    } catch (e) { if (estado) estado.textContent = 'Sin conexión: se guardará al volver. Lo escrito sigue aquí.'; }
    enCurso = false;
    if (pendiente) { pendiente = false; guardar(); }
  }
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
        if (el.type === 'radio') el.checked = el.value === contenido[el.name]; else el.value = contenido[el.name];
      });
      banner.hidden = true; guardar();
    });
  }).catch(function () { });
})();

// El índice resalta la sección visible: al hacer clic, al desplazarse y con el historial (Blazor intercepta los enlaces internos y no siempre dispara «hashchange»).
(function () {
  var indice = document.getElementById('consulta-secciones');
  if (!indice) return;
  var enlaces = Array.from(indice.querySelectorAll('a'));
  var secciones = enlaces.map(function (a) { return a.hash ? document.getElementById(a.hash.slice(1)) : null; });
  // El encabezado del paciente queda fijo arriba: el índice y las herramientas se colocan justo debajo de él (nunca tapados).
  var raiz = document.documentElement, encabezado = document.querySelector('.orl-at-head'), bajo = 0;
  function medir() {
    if (!encabezado) return;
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
  }
  function porDesplazamiento() {
    var se = document.scrollingElement || document.documentElement;
    var alFinal = window.innerHeight + se.scrollTop >= se.scrollHeight - 8;      // al final de la página las últimas secciones nunca llegan arriba
    var corte = Math.max(window.innerHeight * (alFinal ? 0.75 : 0.3), bajo + 40), mejor = 0;
    secciones.forEach(function (s, k) { if (s && s.getBoundingClientRect().top <= corte) mejor = k; });
    marcar(mejor);
  }
  enlaces.forEach(function (a, k) { a.addEventListener('click', function () { marcar(k); }); });
  var espera = null;
  window.addEventListener('scroll', function () { if (espera) return; espera = requestAnimationFrame(function () { espera = null; porDesplazamiento(); }); }, { passive: true, capture: true });   // sigue el desplazamiento mientras se mueve, no cuando se detiene
  window.addEventListener('hashchange', function () { var k = enlaces.findIndex(function (a) { return a.hash === window.location.hash; }); if (k >= 0) marcar(k); });
  // Al guardar (o agregar una alergia, finalizar…) la página se vuelve a cargar: se recuerda la sección y su posición en pantalla para dejar al usuario donde estaba.
  var KEY = 'orl-at-pos:', formAt = document.getElementById('atencion-form');
  if (formAt) formAt.addEventListener('submit', function () {
    var i = enlaces.findIndex(function (a) { return a.getAttribute('aria-current') === 'location'; });
    var s = i >= 0 ? secciones[i] : null;
    if (!s) return;
    window.name = KEY + JSON.stringify({ p: window.location.pathname, id: s.id, t: Math.round(s.getBoundingClientRect().top) });   // window.name sobrevive a la recarga de la pestaña sin usar almacenamiento
  });
  var guardada = null;
  if (window.name.indexOf(KEY) === 0) { try { guardada = JSON.parse(window.name.slice(KEY.length)); } catch (e) { } window.name = ''; }
  var inicial = enlaces.findIndex(function (a) { return a.hash === window.location.hash; });
  if (guardada && guardada.p === window.location.pathname && !window.location.hash) {
    var destino = document.getElementById(guardada.id);
    if (destino) {
      var ir = function () { window.scrollTo({ top: window.scrollY + destino.getBoundingClientRect().top - guardada.t, behavior: 'instant' }); porDesplazamiento(); };
      ir(); window.addEventListener('load', ir, { once: true });
    } else porDesplazamiento();
  } else if (inicial >= 0) marcar(inicial); else porDesplazamiento();
}());
