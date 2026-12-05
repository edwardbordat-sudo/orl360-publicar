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

// El índice sigue el destino de la URL, incluido el historial del navegador.
(function () {
  var indice = document.getElementById('consulta-secciones');
  if (!indice) return;
  var enlaces = Array.from(indice.querySelectorAll('a'));
  function actualizarSeccion() {
    enlaces.forEach(function (enlace) {
      if (enlace.hash === window.location.hash) enlace.setAttribute('aria-current', 'location');
      else enlace.removeAttribute('aria-current');
    });
  }
  window.addEventListener('hashchange', actualizarSeccion);
  actualizarSeccion();
}());
