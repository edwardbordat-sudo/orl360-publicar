// Captura de la firma manuscrita en un lienzo (dedo, lápiz o mouse). Guarda los trazos normalizados (0..1) en el campo oculto «Trazo».
(function () {
  var canvas = document.getElementById('firma-lienzo');
  if (!canvas || canvas.dataset.orlInit) return;
  canvas.dataset.orlInit = '1';
  var input = document.getElementById('Trazo'), aviso = document.getElementById('firma-aviso'), form = canvas.closest('form');
  var ctx = canvas.getContext('2d');
  var strokes = [], current = null;
  try { strokes = input.value ? JSON.parse(input.value) : []; } catch (e) { strokes = []; }   // si el envío falló, la firma ya dibujada se conserva
  function size() {
    var r = canvas.getBoundingClientRect(); if (!r.width || !r.height) return;   // oculto (sección o bloque cerrado): se ajusta al mostrarse
    var d = window.devicePixelRatio || 1, w = Math.round(r.width * d), h = Math.round(r.height * d);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    redraw();
  }
  function pos(e) { var r = canvas.getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))]; }
  function redraw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.lineWidth = 2 * (window.devicePixelRatio || 1); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#000';
    strokes.forEach(function (s) { ctx.beginPath(); s.forEach(function (p, i) { var x = p[0] * canvas.width, y = p[1] * canvas.height; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }); if (s.length === 1) ctx.lineTo(s[0][0] * canvas.width + .1, s[0][1] * canvas.height); ctx.stroke(); });
  }
  function guardar() { input.value = strokes.length ? JSON.stringify(strokes.map(function (s) { return s.map(function (p) { return [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000]; }); })) : ''; if (aviso && strokes.length) aviso.hidden = true; }
  canvas.addEventListener('pointerdown', function (e) { if (e.button > 0 || current) return; canvas.setPointerCapture(e.pointerId); current = { id: e.pointerId, s: [pos(e)] }; strokes.push(current.s); redraw(); guardar(); e.preventDefault(); });
  canvas.addEventListener('pointermove', function (e) { if (!current || e.pointerId !== current.id) return; current.s.push(pos(e)); redraw(); e.preventDefault(); });
  ['pointerup', 'pointercancel'].forEach(function (n) { canvas.addEventListener(n, function (e) { if (current && e.pointerId === current.id) { current = null; guardar(); } }); });
  document.getElementById('firma-borrar').addEventListener('click', function () { strokes = []; current = null; redraw(); guardar(); });
  if (window.ResizeObserver) new ResizeObserver(size).observe(canvas); else window.addEventListener('resize', size);
  size();
  if (!form) return;
  form.addEventListener('submit', function (e) {
    guardar();
    if (aviso && !strokes.length && e.submitter && e.submitter.value === 'firmar') { e.preventDefault(); e.stopImmediatePropagation(); aviso.hidden = false; canvas.scrollIntoView({ block: 'center' }); }
  }, true);
  // Se muestra solo el texto del consentimiento elegido
  var plantilla = form.querySelector('[data-con-plantilla]');
  if (plantilla) {
    var ver = function () { form.querySelectorAll('[data-con-texto]').forEach(function (d) { d.hidden = d.dataset.conTexto !== plantilla.value; }); };
    plantilla.addEventListener('change', ver); ver();
  }
  // Los datos del paciente se proponen solo cuando firma el paciente
  var quien = form.querySelector('[data-con-firmante]');
  if (quien) quien.addEventListener('change', function () {
    form.querySelectorAll('[data-con-paciente]').forEach(function (i) { var p = i.dataset.conPaciente; if (quien.value === 'Paciente') { if (!i.value) i.value = p; } else if (i.value === p) i.value = ''; });
  });
})();
