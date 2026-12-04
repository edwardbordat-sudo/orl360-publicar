// Captura de la firma manuscrita en un lienzo. Guarda los trazos normalizados (0..1) en el campo oculto «Trazo».
(function () {
  var canvas = document.getElementById('firma-lienzo');
  if (!canvas) return;
  var input = document.getElementById('Trazo');
  var ctx = canvas.getContext('2d');
  var strokes = [], current = null;
  function size() { var r = canvas.getBoundingClientRect(); canvas.width = r.width; canvas.height = r.height; redraw(); }
  function pos(e) { var r = canvas.getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))]; }
  function redraw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#000';
    strokes.forEach(function (s) { ctx.beginPath(); s.forEach(function (p, i) { var x = p[0] * canvas.width, y = p[1] * canvas.height; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }); if (s.length === 1) ctx.lineTo(s[0][0] * canvas.width + .1, s[0][1] * canvas.height); ctx.stroke(); });
    input.value = strokes.length ? JSON.stringify(strokes.map(function (s) { return s.map(function (p) { return [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000]; }); })) : '';
  }
  canvas.addEventListener('pointerdown', function (e) { canvas.setPointerCapture(e.pointerId); current = [pos(e)]; strokes.push(current); redraw(); e.preventDefault(); });
  canvas.addEventListener('pointermove', function (e) { if (!current) return; current.push(pos(e)); redraw(); e.preventDefault(); });
  ['pointerup', 'pointercancel'].forEach(function (n) { canvas.addEventListener(n, function () { current = null; }); });
  document.getElementById('firma-borrar').addEventListener('click', function () { strokes = []; current = null; redraw(); });
  window.addEventListener('resize', size); size();
})();
