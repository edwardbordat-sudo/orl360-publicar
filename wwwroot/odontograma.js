// Odontograma: un clic en el dibujo envía el formulario con el diente, la superficie y la convención elegida. Sin JavaScript queda el registro con listas.
(function () {
  "use strict";
  if (window.orlOdontograma) return; window.orlOdontograma = true;
  var inicio = null;   // primer diente de un tramo (prótesis, ortodoncia)
  function $(id) { return document.getElementById(id); }
  function elegida() { return document.querySelector('#odo-form input[name="OConv"]:checked'); }
  function ayuda(t) { var a = $("odo-ayuda"); if (a) a.textContent = t; }
  function limpiar() { inicio = null; document.querySelectorAll(".odo-inicio").forEach(function (e) { e.classList.remove("odo-inicio"); }); }
  function guia() {
    var c = elegida(); if (!c) return;
    var n = "«" + c.getAttribute("data-nombre") + "»", a = c.getAttribute("data-alcance");
    if (a === "Ver") { ayuda("Elija una convención y haga clic en el diente."); return; }
    ayuda(a === "Tramo" ? n + ": haga clic en el primer diente y luego en el último." : a === "Diente" ? n + ": haga clic en el diente. Un segundo clic quita la marca." : n + ": haga clic en la superficie del diente. Un segundo clic quita la marca.");
  }
  document.addEventListener("change", function (e) { if (e.target.name === "OConv" && e.target.closest("#odo-form")) { limpiar(); guia(); } });
  document.addEventListener("click", function (e) {
    var p = e.target.closest && e.target.closest("[data-odo-diente]"); if (!p) return;
    var c = elegida(), f = $("odo-form"); if (!f) return;
    if (!c) { ayuda("Elija primero una convención."); return; }
    var d = p.getAttribute("data-odo-diente"), alc = c.getAttribute("data-alcance"), hasta = "";
    if (alc === "Tramo") {
      if (!inicio) {
        inicio = d; document.querySelectorAll('[data-odo-diente="' + d + '"]').forEach(function (x) { x.classList.add("odo-inicio"); });
        ayuda("Desde el diente " + d + ": ahora haga clic en el último diente del tramo."); return;
      }
      hasta = d; d = inicio; limpiar();
    }
    var o = $("ODiente"); o.value = d; $("OHasta").value = hasta; $("OSup").value = alc === "Superficie" ? p.getAttribute("data-odo-sup") : ""; $("ONota").value = "";
    f.requestSubmit($("odo-alternar"));
  });
})();
