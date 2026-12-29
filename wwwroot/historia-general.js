// Suma de Glasgow (O + V + M) en vivo; el servidor la recalcula al guardar.
(function () {
  'use strict';
  var o = document.getElementById('GlasgowO'), v = document.getElementById('GlasgowV'), m = document.getElementById('GlasgowM'), t = document.getElementById('orl-glasgow-total');
  if (!o || !v || !m || !t || t.dataset.orlInit) return;
  t.dataset.orlInit = '1';
  function sumar() {
    var a = +o.value, b = +v.value, c = +m.value;
    t.textContent = (a && b && c) ? (a + b + c) + '/15' : '—/15';
    t.classList.toggle('orl-glasgow-listo', !!(a && b && c));
  }
  [o, v, m].forEach(function (e) { e.addEventListener('change', sumar); });
  var n = document.getElementById('orl-glasgow-normal');
  if (n) n.addEventListener('click', function () {
    [[o, '4'], [v, '5'], [m, '6']].forEach(function (x) { x[0].value = x[1]; x[0].dispatchEvent(new Event('change', { bubbles: true })); });
  });
  var fo = document.getElementById('atencion-form'); if (fo) fo.addEventListener('orl-restaurado', sumar);
  sumar();
}());

// Al restaurar un borrador anterior pueden volver datos de los campos por sistema: se muestran los que tengan texto.
(function () {
  'use strict';
  var f = document.getElementById('atencion-form'); if (!f || f.dataset.orlHg) return; f.dataset.orlHg = '1';
  f.addEventListener('orl-restaurado', function () {
    Array.prototype.forEach.call(document.querySelectorAll('[data-hg-campo][hidden]'), function (d) { if (d.querySelector('textarea').value.trim()) d.hidden = false; });
  });
}());
