/* Campanita de notificaciones y campana de novedades de la barra superior. */
(function () {
  "use strict";
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function cuando(utc) {
    var d = new Date(utc); if (isNaN(d)) return "";
    var s = Math.max(0, (Date.now() - d.getTime()) / 1000);
    if (s < 60) return "hace un momento";
    if (s < 3600) return "hace " + Math.floor(s / 60) + " min";
    if (s < 86400) return "hace " + Math.floor(s / 3600) + " h";
    return d.toLocaleDateString("es-CO", { day: "2-digit", month: "2-digit" }) + " " + d.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" });
  }
  var timer = null, ultimoConteo = null, audio = null;
  /* Sonido corto de dos notas generado en el navegador (sin archivos). Los navegadores solo lo permiten después de que la persona haya hecho clic o tocado la página. */
  function sonar() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      audio = audio || new AC(); if (audio.state === "suspended") audio.resume();
      [[880, 0], [1175, 0.18]].forEach(function (nota) {
        var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + nota[1];
        o.type = "sine"; o.frequency.value = nota[0];
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
        o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + 0.5);
      });
    } catch (e) { /* sin audio disponible */ }
  }
  document.addEventListener("click", function () { if (!audio) { try { var AC = window.AudioContext || window.webkitAudioContext; if (AC) audio = new AC(); } catch (e) {} } }, { once: true });
  function raiz() { return document.querySelector("[data-notif]"); }
  function pintarConteo(n) {
    var b = document.querySelector("[data-notif-n]"); if (!b) return;
    b.textContent = n > 99 ? "99+" : String(n); b.hidden = n <= 0;
    var btn = document.querySelector("[data-notif-btn]"); if (btn) btn.classList.toggle("orl-campana-activa", n > 0);
    if (ultimoConteo !== null && n > ultimoConteo) { if (btn) { btn.classList.remove("orl-campana-suena"); void btn.offsetWidth; btn.classList.add("orl-campana-suena"); } sonar(); }
    ultimoConteo = n;
  }
  async function cargar(conLista) {
    try {
      var r = await fetch("notificaciones/datos", { credentials: "same-origin", headers: { Accept: "application/json" } });
      if (!r.ok) return;
      var j = await r.json(); pintarConteo(j.noLeidas);
      if (conLista) {
        var ul = document.querySelector("[data-notif-lista]"); if (!ul) return;
        ul.innerHTML = j.items.length ? j.items.map(function (x) {
          return '<li class="' + (x.leida ? "" : "orl-notif-nueva") + '"><a href="' + esc(x.url || "") + '" data-notif-id="' + x.id + '"><strong>' + esc(x.titulo) + '</strong>' + (x.mensaje ? '<span>' + esc(x.mensaje) + '</span>' : "") + '<small class="text-muted">' + esc(cuando(x.utc)) + '</small></a></li>';
        }).join("") : '<li class="orl-campana-vacia">No tiene notificaciones.</li>';
      }
    } catch (e) { /* sin conexión: se reintenta */ }
  }
  function leer(id) { return fetch("notificaciones/leer" + (id ? "?id=" + id : ""), { method: "POST", credentials: "same-origin" }).catch(function () {}); }
  function cerrarTodo(salvo) {
    document.querySelectorAll(".orl-campana-panel").forEach(function (p) { if (p !== salvo) { p.hidden = true; var b = p.parentElement.querySelector("button[aria-expanded]"); if (b) b.setAttribute("aria-expanded", "false"); } });
  }
  function alternar(btn, panel, alAbrir) {
    var abrir = panel.hidden; cerrarTodo(panel); panel.hidden = !abrir; btn.setAttribute("aria-expanded", abrir ? "true" : "false");
    if (abrir && alAbrir) alAbrir();
  }
  document.addEventListener("click", function (e) {
    var t = e.target;
    var bn = t.closest && t.closest("[data-notif-btn]");
    if (bn) { alternar(bn, document.querySelector("[data-notif-panel]"), function () { cargar(true); }); return; }
    var bv = t.closest && t.closest("[data-nov-btn]");
    if (bv) {
      alternar(bv, document.querySelector("[data-nov-panel]"), function () {
        var cont = document.querySelector("[data-novedades]"); try { localStorage.setItem("orl.novedades.visto", cont.getAttribute("data-ultima")); } catch (x) {}
        var p = document.querySelector("[data-nov-n]"); if (p) p.hidden = true;
      });
      return;
    }
    var todas = t.closest && t.closest("[data-notif-todas]");
    if (todas) { leer().then(function () { cargar(true); }); return; }
    var a = t.closest && t.closest("[data-notif-id]");
    if (a) { leer(a.getAttribute("data-notif-id")); return; }
    if (!(t.closest && t.closest(".orl-campana"))) cerrarTodo(null);
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") cerrarTodo(null); });
  function iniciar() {
    if (!raiz()) return;
    var cont = document.querySelector("[data-novedades]");
    if (cont) { var v = null; try { v = localStorage.getItem("orl.novedades.visto"); } catch (x) {} var p = document.querySelector("[data-nov-n]"); if (p) p.hidden = (v === cont.getAttribute("data-ultima")); }
    var n0 = document.querySelector("[data-notif-n]"); ultimoConteo = n0 && !n0.hidden ? parseInt(n0.textContent, 10) || 0 : 0;
    if (timer) clearInterval(timer);
    timer = setInterval(function () { if (!document.hidden) cargar(!document.querySelector("[data-notif-panel]").hidden); }, 30000);
  }
  document.addEventListener("DOMContentLoaded", iniciar);
  function enganchar() { if (window.Blazor && Blazor.addEventListener) Blazor.addEventListener("enhancednavigationend", iniciar); else setTimeout(enganchar, 300); }
  enganchar();
  if (document.readyState !== "loading") iniciar();
})();

/* Cierre de sesión: mientras se cierra, un aviso a pantalla completa («Cerrando sesión…») hasta que llega la pantalla de ingreso con el mensaje de salida. */
document.addEventListener("submit", function (e) {
  var f = e.target; if (!f || !f.hasAttribute || !f.hasAttribute("data-saliendo") || e.defaultPrevented) return;
  if (document.getElementById("orl-saliendo")) { e.preventDefault(); return; }
  e.preventDefault();                                                                  // el cierre real se envía tras 3 segundos de aviso
  var d = document.createElement("div"); d.id = "orl-saliendo"; d.className = "orl-saliendo"; d.setAttribute("role", "status"); d.setAttribute("aria-live", "polite");
  d.innerHTML = '<div class="orl-saliendo-caja"><span class="orl-saliendo-giro" aria-hidden="true"></span><strong>Cerrando sesión…</strong><span>Guardando su salida de forma segura. Hasta pronto,</span><span class="orl-saliendo-nombre"></span></div>';
  d.querySelector(".orl-saliendo-nombre").textContent = (f.getAttribute("data-usuario") || "").trim();
  document.body.appendChild(d);
  setTimeout(function () { f.submit(); }, 3000);
});
window.addEventListener("pageshow", function () { var d = document.getElementById("orl-saliendo"); if (d) d.remove(); });
