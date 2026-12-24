(function () {
  function iniciar() {
    var raiz = document.querySelector('[data-manual]');
    if (!raiz || raiz.dataset.listo) return; raiz.dataset.listo = '1';
    var clave = 'orl-manual-pasos';
    var hechos = {}; try { hechos = JSON.parse(localStorage.getItem(clave) || '{}'); } catch (e) { hechos = {}; }
    var pasos = raiz.querySelectorAll('[data-man-paso]');
    var avance = raiz.querySelector('[data-man-avance]');
    function contar() { var n = 0; pasos.forEach(function (p) { if (p.checked) n++; }); avance.textContent = 'Avance: ' + n + ' de ' + pasos.length + ' pasos'; }
    pasos.forEach(function (p) {
      p.checked = !!hechos[p.dataset.manPaso];
      p.addEventListener('change', function () { if (p.checked) hechos[p.dataset.manPaso] = 1; else delete hechos[p.dataset.manPaso]; try { localStorage.setItem(clave, JSON.stringify(hechos)); } catch (e) { } contar(); });
    });
    contar();
    var caps = raiz.querySelectorAll('[data-man-cap]');
    var buscar = raiz.querySelector('[data-man-buscar]');
    var vacio = raiz.querySelector('[data-man-vacio]');
    function norm(s) { return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
    buscar.addEventListener('input', function () {
      var q = norm(buscar.value.trim()), visibles = 0;
      caps.forEach(function (c) {
        var ok = !q || norm(c.dataset.manTexto).indexOf(q) >= 0; c.hidden = !ok; if (ok) visibles++;
        var l = raiz.querySelector('[data-man-link="' + c.id + '"]'); if (l) l.parentElement.hidden = !ok;
      });
      vacio.hidden = visibles > 0;
    });
    var enlaces = raiz.querySelectorAll('[data-man-link]');
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) enlaces.forEach(function (l) { l.classList.toggle('activo', l.dataset.manLink === e.target.id); }); });
      }, { rootMargin: '-20% 0px -70% 0px' });
      caps.forEach(function (c) { io.observe(c); });
    }
    raiz.querySelector('[data-man-imprimir]').addEventListener('click', function () { window.print(); });
  }
  document.addEventListener('DOMContentLoaded', iniciar);
  if (window.Blazor && Blazor.addEventListener) Blazor.addEventListener('enhancedload', iniciar);
  else document.addEventListener('enhancedload', iniciar);
})();
