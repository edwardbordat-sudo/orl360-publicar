// Preferencias de pantalla (texto grande, alto contraste, menú) recordadas en este navegador.
(function () {
  var h = document.documentElement, K = { texto: "orl-texto-grande", contraste: "orl-contraste" };
  function leer(k) { try { return localStorage.getItem("orl360." + k) === "1"; } catch (e) { return false; } }
  function guardar(k, v) { try { localStorage.setItem("orl360." + k, v ? "1" : "0"); } catch (e) { } }
  // Dentro de una atención clínica el menú se oculta solo para dar todo el ancho al registro (no cambia la preferencia guardada);
  // con el botón de menú se puede abrir durante esa atención y al salir vuelve a lo que cada persona tenga configurado.
  // El estado vive en memoria (no depende de que el navegador permita guardar datos) y se reinicia al entrar a otra atención.
  var atAbierto = false, atRuta = "";
  function enAtencion() { return /\/atencion\/\d+(\/|$)/.test(window.location.pathname); }
  function idAtencion() { var m = /\/atencion\/(\d+)/.exec(window.location.pathname); return m ? m[1] : ""; }
  function menuCerrado() {
    if (window.innerWidth < 992) return false;
    if (!enAtencion()) { atAbierto = false; atRuta = ""; return leer("menucerrado"); }
    if (idAtencion() !== atRuta) { atRuta = idAtencion(); atAbierto = false; }
    return !atAbierto;
  }
  function aplicar() {
    h.classList.toggle(K.texto, leer("texto"));
    h.classList.toggle(K.contraste, leer("contraste"));
    h.classList.toggle("orl-menu-cerrado", menuCerrado());
    document.querySelectorAll("[data-orl=texto]").forEach(function (b) { b.setAttribute("aria-pressed", leer("texto")); });
    document.querySelectorAll("[data-orl=contraste]").forEach(function (b) { b.setAttribute("aria-pressed", leer("contraste")); });
  }
  aplicar();
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-orl]");
    if (!b) { if (e.target.closest && !e.target.closest(".orl-side")) h.classList.remove("orl-menu-abierto"); return; }
    var t = b.getAttribute("data-orl");
    if (t === "texto" || t === "contraste") { guardar(t, !leer(t)); }
    else if (t === "clave") {
      var i = document.getElementById(b.getAttribute("data-target"));
      if (i) { var ver = i.type === "password"; i.type = ver ? "text" : "password"; b.textContent = ver ? "Ocultar" : "Mostrar"; }
      return;
    }
    else if (t === "menu") {
      if (window.innerWidth >= 992 && enAtencion()) { menuCerrado(); atAbierto = !atAbierto; }
      else if (window.innerWidth >= 992) guardar("menucerrado", !leer("menucerrado"));
      else h.classList.toggle("orl-menu-abierto");
      e.stopPropagation();
    }
    aplicar();
  });
  document.addEventListener("DOMContentLoaded", aplicar);
  window.addEventListener("popstate", aplicar);
  window.addEventListener("resize", aplicar);
  // Con la navegación mejorada de Blazor la página cambia sin recargarse: «Blazor» aún no existe cuando se lee este archivo, así que se detectan
  // los cambios de dirección y de contenido directamente. Así el menú se oculta y el índice se activa desde la primera vez que se entra a la atención.
  var espera = null;
  function alCambiar() {
    if (espera) return;
    espera = requestAnimationFrame(function () {
      espera = null; aplicar();
      var f = document.getElementById("atencion-form"), i = document.getElementById("consulta-secciones");
      var c1 = document.querySelector("[data-cie10],[data-cups],[data-cum]");
      if ((f && !f.dataset.orlInit) || (i && !i.dataset.orlInit) || (c1 && !c1.dataset.orlCat)) setTimeout(function () {   // si Blazor no ejecutó atencion.js, se carga
        var f2 = document.getElementById("atencion-form"), i2 = document.getElementById("consulta-secciones");
        if ((f2 && !f2.dataset.orlInit) || (i2 && !i2.dataset.orlInit)) { var s = document.createElement("script"); s.src = new URL("atencion.js", document.baseURI).href; document.body.appendChild(s); }
        var c2 = document.querySelector("[data-cie10],[data-cups],[data-cum]");
        if (c2 && !c2.dataset.orlCat) { var s2 = document.createElement("script"); s2.src = new URL("catalogos.js", document.baseURI).href; document.body.appendChild(s2); }
      }, 150);
    });
  }
  ["pushState", "replaceState"].forEach(function (m) {
    var o = history[m];
    history[m] = function () { var r = o.apply(this, arguments); alCambiar(); return r; };
  });
  new MutationObserver(alCambiar).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener("load", function () { if (window.Blazor && Blazor.addEventListener) Blazor.addEventListener("enhancedload", alCambiar); alCambiar(); });
  // Impresión: delegada en el documento para que funcione aunque la página llegue por navegación mejorada (los <script> del cuerpo no se ejecutan).
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-imprimir]"); if (b) { e.preventDefault(); window.print(); } });
  function autoImprimir() {
    var b = document.querySelector('[data-imprimir][data-auto="1"]');
    if (b && !b.dataset.orlImpreso) { b.dataset.orlImpreso = "1"; setTimeout(function () { window.print(); }, 700); }
  }
  new MutationObserver(autoImprimir).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener("load", autoImprimir);
  // Indicador de avance al ingresar: el botón muestra «Ingresando… N %» mientras el servidor responde (el porcentaje es un avance estimado).
  document.addEventListener("submit", function (e) {
    var f = e.target, b = f.querySelector && f.querySelector("button[data-progreso]");
    if (!b || b.dataset.orlOcupado || (f.checkValidity && !f.checkValidity())) return;
    b.dataset.orlOcupado = "1";
    var texto = b.dataset.progreso, n = 0, barra = document.createElement("span"); barra.className = "orl-progreso-barra"; b.appendChild(barra);
    function paso() { n = Math.min(95, n + Math.max(1, Math.round((95 - n) / 12))); b.firstChild.nodeValue = texto + "… " + n + " %"; barra.style.width = n + "%"; }
    b.firstChild.nodeValue = texto + "… 0 %"; b.setAttribute("aria-busy", "true"); b.classList.add("orl-btn-ocupado");
    var t = setInterval(function () { if (!b.isConnected) clearInterval(t); else paso(); }, 120);
    setTimeout(function () { b.disabled = true; }, 0);   // se desactiva después del envío para no repetir el clic
  });
})();
