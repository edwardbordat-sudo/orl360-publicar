// Menú lateral: grupos desplegables, reordenables arrastrando (o con Alt + flecha arriba/abajo) y recordados en este navegador.
(function () {
  var KEY = function () { return "orl360.menu." + (location.pathname.split("/")[1] || ""); };
  function leer() { try { return JSON.parse(localStorage.getItem(KEY())) || {}; } catch (e) { return {}; } }
  function guardar(st) { try { localStorage.setItem(KEY(), JSON.stringify(st)); } catch (e) { } }
  function raiz() { return document.getElementById("orl-side-grupos"); }
  function ordenar(cont, selector, attr, ids) {
    if (!ids) return;
    ids.forEach(function (id) {
      var el = Array.prototype.find.call(cont.children, function (c) { return c.matches(selector) && c.getAttribute(attr) === id; });
      if (el) cont.appendChild(el);   // los que no están en la lista (menú nuevo) quedan al final
    });
  }
  // La posición de desplazamiento del menú se conserva entre pantallas (no vuelve arriba al elegir una opción).
  var SK = "orl360.menu.scroll";
  function restaurarScroll() {
    var m = document.querySelector(".orl-side"); if (!m) return;
    var y = 0; try { y = parseInt(sessionStorage.getItem(SK) || "0", 10) || 0; } catch (e) { }
    if (y > 0) m.scrollTop = y;
  }
  document.addEventListener("scroll", function (e) {
    if (e.target && e.target.classList && e.target.classList.contains("orl-side")) { try { sessionStorage.setItem(SK, String(e.target.scrollTop)); } catch (x) { } }
  }, true);
  function aplicar() {
    var r = raiz(); if (!r) return;
    var st = leer();
    ordenar(r, "details", "data-grupo", st.grupos);
    r.querySelectorAll("details.orl-side-grupo").forEach(function (d) {
      var g = d.getAttribute("data-grupo");
      ordenar(d.querySelector("ul"), "li", "data-item", (st.items || {})[g]);
      if (st.abiertos && g in st.abiertos && !d.querySelector("a.active")) d.open = !!st.abiertos[g];
    });
    var rb = document.querySelector("[data-menu=reiniciar]"); if (rb) rb.hidden = !(st.grupos || st.items);
    restaurarScroll(); requestAnimationFrame(restaurarScroll);
  }
  function capturar() {
    var r = raiz(), st = leer(); if (!r) return;
    st.grupos = Array.prototype.map.call(r.querySelectorAll("details.orl-side-grupo"), function (d) { return d.getAttribute("data-grupo"); });
    st.items = {};
    r.querySelectorAll("details.orl-side-grupo").forEach(function (d) {
      st.items[d.getAttribute("data-grupo")] = Array.prototype.map.call(d.querySelectorAll("li[data-item]"), function (l) { return l.getAttribute("data-item"); });
    });
    guardar(st);
    var rb = document.querySelector("[data-menu=reiniciar]"); if (rb) rb.hidden = false;
  }
  var arrastrado = null;
  function elemento(t) { return t.closest ? t.closest("li[data-item], details.orl-side-grupo") : null; }
  function limpiar() { document.querySelectorAll(".orl-arrastre-antes, .orl-arrastre-despues, .orl-arrastrando").forEach(function (e) { e.classList.remove("orl-arrastre-antes", "orl-arrastre-despues", "orl-arrastrando"); }); }
  document.addEventListener("dragstart", function (e) {
    var t = e.target; if (!t.closest || !t.closest("#orl-side-grupos")) return;
    arrastrado = t.tagName === "SUMMARY" ? t.parentElement : t.closest("li[data-item]");
    if (!arrastrado) return;
    arrastrado.classList.add("orl-arrastrando");
    e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", arrastrado.getAttribute("data-grupo") || arrastrado.getAttribute("data-item"));
  });
  document.addEventListener("dragover", function (e) {
    if (!arrastrado) return;
    var o = elemento(e.target); if (!o || o === arrastrado) return;
    var mismoTipo = o.tagName === arrastrado.tagName && (o.tagName !== "LI" || o.parentElement === arrastrado.parentElement);
    if (!mismoTipo) return;
    e.preventDefault(); e.dataTransfer.dropEffect = "move";
    document.querySelectorAll(".orl-arrastre-antes, .orl-arrastre-despues").forEach(function (x) { x.classList.remove("orl-arrastre-antes", "orl-arrastre-despues"); });
    var rc = o.getBoundingClientRect(); var antes = e.clientY < rc.top + rc.height / 2;
    o.classList.add(antes ? "orl-arrastre-antes" : "orl-arrastre-despues");
  });
  document.addEventListener("drop", function (e) {
    if (!arrastrado) return;
    var o = elemento(e.target); if (!o || o === arrastrado) { limpiar(); arrastrado = null; return; }
    e.preventDefault();
    var antes = o.classList.contains("orl-arrastre-antes");
    o.parentElement.insertBefore(arrastrado, antes ? o : o.nextSibling);
    limpiar(); arrastrado = null; capturar();
  });
  document.addEventListener("dragend", function () { limpiar(); arrastrado = null; });
  // Teclado: Alt + flecha arriba/abajo sobre un título de grupo o un enlace del menú.
  document.addEventListener("keydown", function (e) {
    if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
    var f = document.activeElement; if (!f || !f.closest || !f.closest("#orl-side-grupos")) return;
    var el = f.tagName === "SUMMARY" ? f.parentElement : f.closest("li[data-item]"); if (!el) return;
    var vecino = e.key === "ArrowUp" ? el.previousElementSibling : el.nextElementSibling; if (!vecino) return;
    e.preventDefault();
    el.parentElement.insertBefore(el, e.key === "ArrowUp" ? vecino : vecino.nextSibling);
    f.focus(); capturar();
  });
  // Recordar grupos abiertos/cerrados (el evento toggle no burbujea: se escucha en captura).
  document.addEventListener("toggle", function (e) {
    var d = e.target; if (!d.matches || !d.matches("details.orl-side-grupo")) return;
    var st = leer(); st.abiertos = st.abiertos || {}; st.abiertos[d.getAttribute("data-grupo")] = d.open; guardar(st);
  }, true);
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-menu=reiniciar]"); if (!b) return;
    try { localStorage.removeItem(KEY()); } catch (x) { }
    location.reload();
  });
  function iniciar() { aplicar(); if (window.Blazor && Blazor.addEventListener && !iniciar.hecho) { iniciar.hecho = true; Blazor.addEventListener("enhancednavigationend", aplicar); } }
  document.addEventListener("DOMContentLoaded", iniciar);
  window.addEventListener("load", iniciar);
  if (document.readyState !== "loading") iniciar();
})();
