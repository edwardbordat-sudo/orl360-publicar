// Preferencias de pantalla (texto grande, alto contraste, menú) recordadas en este navegador.
(function () {
  var h = document.documentElement, K = { texto: "orl-texto-grande", contraste: "orl-contraste" };
  function leer(k) { try { return localStorage.getItem("orl360." + k) === "1"; } catch (e) { return false; } }
  function guardar(k, v) { try { localStorage.setItem("orl360." + k, v ? "1" : "0"); } catch (e) { } }
  // Dentro de una atención clínica el menú se oculta solo para dar todo el ancho al registro (no cambia la preferencia guardada);
  // con el botón de menú se puede abrir durante esa atención y al salir vuelve a lo que cada persona tenga configurado.
  function enAtencion() { return /\/atencion\/\d+(\/|$)/.test(window.location.pathname); }
  function menuAtencionAbierto() { try { return sessionStorage.getItem("orl360.menuAtencionAbierto") === "1"; } catch (e) { return false; } }
  function menuCerrado() {
    if (window.innerWidth < 992) return false;
    return enAtencion() ? !menuAtencionAbierto() : leer("menucerrado");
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
      if (window.innerWidth >= 992 && enAtencion()) { try { sessionStorage.setItem("orl360.menuAtencionAbierto", menuAtencionAbierto() ? "0" : "1"); } catch (e) { } }
      else if (window.innerWidth >= 992) guardar("menucerrado", !leer("menucerrado"));
      else h.classList.toggle("orl-menu-abierto");
      e.stopPropagation();
    }
    aplicar();
  });
  document.addEventListener("DOMContentLoaded", aplicar);
  window.addEventListener("popstate", aplicar);
  window.addEventListener("resize", aplicar);
  if (window.Blazor && Blazor.addEventListener) Blazor.addEventListener("enhancedload", aplicar);
})();
