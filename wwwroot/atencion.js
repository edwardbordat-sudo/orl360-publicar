// Autoguardado del borrador clínico y recuperación tras un cierre inesperado del navegador.
// Guarda en el servidor (no solo en el navegador) cada N segundos si hubo cambios y al dejar de escribir.
(function () {
  var form = document.getElementById('atencion-form');
  if (!form || form.dataset.editable !== '1') return;
  var url = form.dataset.borrador, intervalo = (parseInt(form.dataset.segundos, 10) || 20) * 1000;
  var token = form.querySelector('input[name="__RequestVerificationToken"]').value;
  var estado = document.getElementById('borrador-estado');
  var version = parseInt(form.dataset.version, 10) || 0, ultimo = '', timer = null;

  function campos() {
    var o = {};
    form.querySelectorAll('[data-draft]').forEach(function (el) { o[el.name] = el.value; });
    return o;
  }
  async function guardar() {
    var json = JSON.stringify(campos());
    if (json === ultimo) return;
    try {
      var r = await fetch(url + '?v=' + (version + 1), { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'RequestVerificationToken': token }, body: json });
      if (r.ok) { version++; ultimo = json; if (estado) estado.textContent = 'Borrador guardado ' + new Date().toLocaleTimeString(); }
      else if (estado) estado.textContent = 'No se pudo guardar el borrador (' + r.status + '). Use «Guardar».';
    } catch (e) { if (estado) estado.textContent = 'Sin conexión: el borrador se guardará al volver.'; }
  }
  function programar() { clearTimeout(timer); timer = setTimeout(guardar, 2500); }
  form.addEventListener('input', programar);
  setInterval(guardar, intervalo);
  window.addEventListener('pagehide', function () { var json = JSON.stringify(campos()); if (json !== ultimo) navigator.sendBeacon && fetch(url + '?v=' + (version + 1), { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'RequestVerificationToken': token }, body: json }); });

  // Recuperación: si el borrador guardado es más reciente que lo último guardado en la atención, se ofrece restaurarlo (nunca se aplica solo).
  fetch(url, { credentials: 'same-origin' }).then(function (r) { return r.status === 200 ? r.json() : null; }).then(function (d) {
    if (!d) return;
    version = Math.max(version, d.version);
    var modificado = form.dataset.modificado ? Date.parse(form.dataset.modificado + 'Z') : 0;
    var contenido = JSON.parse(d.contenido);
    var actual = JSON.stringify(campos());
    ultimo = JSON.stringify(contenido);
    if (Date.parse(d.guardadoUtc) <= modificado || JSON.stringify(contenido) === actual) { ultimo = actual; return; }
    var banner = document.getElementById('borrador-recuperar'); if (!banner) return;
    banner.hidden = false;
    document.getElementById('borrador-restaurar').addEventListener('click', function () {
      form.querySelectorAll('[data-draft]').forEach(function (el) { if (contenido[el.name] !== undefined) el.value = contenido[el.name]; });
      banner.hidden = true; guardar();
    });
  }).catch(function () { });
})();
