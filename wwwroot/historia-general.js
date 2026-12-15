// Suma de Glasgow (O + V + M) en vivo; el servidor la recalcula al guardar.
(function () {
  'use strict';
  var o = document.getElementById('GlasgowO'), v = document.getElementById('GlasgowV'), m = document.getElementById('GlasgowM'), t = document.getElementById('orl-glasgow-total');
  if (!o || !v || !m || !t || t.dataset.orlInit) return;
  t.dataset.orlInit = '1';
  function sumar() {
    var a = +o.value, b = +v.value, c = +m.value;
    t.textContent = (a && b && c) ? (a + b + c) + '/15' : '—';
  }
  [o, v, m].forEach(function (e) { e.addEventListener('change', sumar); });
}());
