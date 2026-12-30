// Odontograma interactivo. Al tocar un diente se abre su menú (superficies y convenciones); con una convención elegida en el panel, cada clic marca directamente.
// Todo se envía con el formulario #odo-form. Sin JavaScript queda el registro con listas.
(function () {
  "use strict";
  if (window.orlOdontograma) return; window.orlOdontograma = true;
  var inicio = null, tramoMenu = null;     // primer diente de un tramo (prótesis, ortodoncia) y la convención si salió del menú
  var actual = null, cara = "O";
  function $(id) { return document.getElementById(id); }
  function elegida() { return document.querySelector('#odo-form input[name="OConv"]:checked'); }
  function ayuda(t) { var a = $("odo-ayuda"); if (a) a.textContent = t; }
  function limpiar() { inicio = null; tramoMenu = null; document.querySelectorAll(".odo-inicio").forEach(function (e) { e.classList.remove("odo-inicio"); }); }
  function resaltar(d) { document.querySelectorAll('#odo-lienzo [data-odo-diente="' + d + '"]').forEach(function (x) { x.classList.add("odo-inicio"); }); }
  function guia() {
    var c = elegida(); if (!c) return;
    var n = "«" + c.getAttribute("data-nombre") + "»", a = c.getAttribute("data-alcance");
    if (a === "Ver") { ayuda("Haga clic en un diente para abrir su menú y marcarlo."); return; }
    ayuda(a === "Tramo" ? n + ": haga clic en el primer diente y luego en el último." : a === "Diente" ? n + ": haga clic en el diente. Un segundo clic quita la marca." : n + ": haga clic en la superficie del diente. Un segundo clic quita la marca.");
  }
  function enviar(d, hasta, sup, conv, nota) {
    $("ODiente").value = d; $("OHasta").value = hasta; $("OSup").value = sup; $("ONota").value = nota || ""; $("OMenu").value = conv || "";
    cerrar(); $("odo-form").requestSubmit($("odo-alternar"));
  }
  function nombreCara(d, s) {
    var cuad = Math.floor(d / 10), arriba = cuad === 1 || cuad === 2 || cuad === 5 || cuad === 6;
    return s === "V" ? "Vestibular" : s === "M" ? "Mesial" : s === "D" ? "Distal" : s === "L" ? (arriba ? "Palatina" : "Lingual") : d % 10 >= 4 ? "Oclusal" : "Incisal";
  }

  // ---- menú de un diente
  function cerrar() { var m = $("odo-menu"); if (m) m.hidden = true; if (actual && !inicio) limpiar(); actual = null; }
  function elegirCara(s) { cara = s; document.querySelectorAll("#odo-menu [data-odo-elige]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-odo-elige") === s)); }); }
  function filtrar() {
    var limpio = function (t) { return t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }, q = limpio($("odo-menu-buscar").value.trim());
    document.querySelectorAll("#odo-menu .odo-menu-grupo").forEach(function (g) {
      var hay = 0; g.querySelectorAll("[data-odo-poner]").forEach(function (b) { var ok = !q || limpio(b.getAttribute("data-nombre")).indexOf(q) >= 0; b.hidden = !ok; if (ok) hay++; }); g.hidden = !hay;
    });
  }
  function abrir(d, s, x, y) {
    var m = $("odo-menu"); if (!m) return;
    limpiar(); actual = +d; resaltar(d); $("odo-menu-t").textContent = "Diente " + d;
    var cuad = Math.floor(actual / 10), arriba = cuad === 1 || cuad === 2 || cuad === 5 || cuad === 6, derecha = cuad === 1 || cuad === 4 || cuad === 5 || cuad === 8;
    var sitio = { V: arriba ? "a" : "b", L: arriba ? "b" : "a", M: derecha ? "d" : "i", D: derecha ? "i" : "d", O: "c" };   // igual que en el dibujo
    m.querySelectorAll("[data-odo-elige]").forEach(function (b) { var c = b.getAttribute("data-odo-elige"); b.textContent = nombreCara(actual, c); b.style.gridArea = sitio[c]; });
    elegirCara("VLMDO".indexOf(s) >= 0 && s ? s : "O");
    var ul = $("odo-menu-suyas"); ul.textContent = "";
    JSON.parse(m.getAttribute("data-marcas") || "[]").filter(function (k) { return +k[0] === actual; }).forEach(function (k) {
      var li = document.createElement("li"), t = document.createElement("span"), b = document.createElement("button");
      t.textContent = k[3] + (k[1] ? " · " + nombreCara(actual, k[1]) : ""); t.style.color = k[4]; b.type = "button"; b.textContent = "Quitar"; b.setAttribute("aria-label", "Quitar " + t.textContent);
      b.addEventListener("click", function () { enviar(actual, "", k[1], k[2]); }); li.append(t, b); ul.append(li);
    });
    $("odo-menu-buscar").value = ""; $("odo-menu-nota").value = ""; filtrar();
    m.hidden = false; m.style.left = m.style.top = m.style.transform = ""; m.querySelector(".odo-menu-cuerpo").scrollTop = 0;
    if (x !== undefined && window.innerWidth >= 768) {     // junto al diente, sin salirse de la pantalla; en el celular queda centrado
      var w = m.offsetWidth, h = m.offsetHeight, l = x + 28 + w < window.innerWidth ? x + 28 : x - 28 - w;
      m.style.transform = "none"; m.style.left = Math.max(8, Math.min(l, window.innerWidth - w - 8)) + "px"; m.style.top = Math.max(8, Math.min(y - h / 3, window.innerHeight - h - 8)) + "px";
    }
    $("odo-menu-t").focus({ preventScroll: true });
  }

  document.addEventListener("change", function (e) { if (e.target.name === "OConv" && e.target.closest("#odo-form")) { limpiar(); guia(); } });
  document.addEventListener("input", function (e) { if (e.target.id === "odo-menu-buscar") filtrar(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && (actual || inicio)) { cerrar(); limpiar(); guia(); } });
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t.closest) return;
    var p = t.closest("[data-odo-diente]");
    if (p) {
      var ir = p.closest("[data-odo-ir]"), d = p.getAttribute("data-odo-diente"), sup = p.getAttribute("data-odo-sup");
      if (ir) { location.assign(new URL(ir.getAttribute("data-odo-ir") + "?diente=" + d + "&sup=" + sup, document.baseURI)); return; }   // desde la atención (que se autoguarda al salir)
      if (!$("odo-form")) return;
      if (inicio && tramoMenu) { var a = inicio, k = tramoMenu; limpiar(); enviar(a, d, "", k); return; }
      var c = elegida(), alc = c ? c.getAttribute("data-alcance") : "Ver";
      if (alc === "Ver") { abrir(d, sup, e.clientX, e.clientY); return; }
      if (alc === "Tramo") {
        if (!inicio) { inicio = d; resaltar(d); ayuda("Desde el diente " + d + ": ahora haga clic en el último diente del tramo."); return; }
        var de = inicio; limpiar(); enviar(de, d, "", ""); return;
      }
      enviar(d, "", alc === "Superficie" ? sup : "", ""); return;
    }
    if (!actual) return;
    if (t.closest("[data-odo-cerrar]") || !t.closest("#odo-menu")) { cerrar(); return; }
    var s = t.closest("[data-odo-elige]"); if (s) { elegirCara(s.getAttribute("data-odo-elige")); return; }
    var b = t.closest("[data-odo-poner]"); if (!b) return;
    var cod = b.getAttribute("data-odo-poner"), al = b.getAttribute("data-alcance");
    if (al === "Tramo") {
      var desde = actual; $("odo-menu").hidden = true; actual = null; limpiar(); inicio = desde; tramoMenu = cod; resaltar(desde);
      ayuda("«" + b.getAttribute("data-nombre") + "» desde el diente " + desde + ": ahora haga clic en el último diente del tramo."); return;
    }
    enviar(actual, "", al === "Superficie" ? cara : "", cod, $("odo-menu-nota").value.trim());
  });

  // llega desde la atención con el diente ya tocado
  function alLlegar() {
    var m = $("odo-menu"), d = m && m.getAttribute("data-abrir"); if (!d) return;
    m.removeAttribute("data-abrir"); if (document.querySelector('#odo-lienzo [data-odo-diente="' + d + '"]')) abrir(d, m.getAttribute("data-abrir-sup") || "O");
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", alLlegar); else alLlegar();
  window.addEventListener("load", function () { if (window.Blazor && Blazor.addEventListener) Blazor.addEventListener("enhancedload", alLlegar); });
})();
