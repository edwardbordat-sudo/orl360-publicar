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
    return d.toLocaleDateString("es-CO", { day: "2-digit", month: "2-digit", timeZone: "America/Bogota" }) + " " + d.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", timeZone: "America/Bogota" });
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
    ultimoConteo = n;
  }
  /* Avisos emergentes: entran girando en remolino al centro, se quedan unos segundos y vuelan en espiral hasta la campanita. */
  var cola = [], mostrando = false, ultimoId = null;
  try { var g = sessionStorage.getItem("orl.notif.ultimo"); if (g !== null) ultimoId = parseInt(g, 10); } catch (e) {}
  function guardarUltimo() { try { sessionStorage.setItem("orl.notif.ultimo", String(ultimoId)); } catch (e) {} }
  function sacudirCampana() { var btn = document.querySelector("[data-notif-btn]"); if (btn) { btn.classList.remove("orl-campana-suena"); void btn.offsetWidth; btn.classList.add("orl-campana-suena"); } }
  function siguienteAviso() {
    var x = cola.shift(); if (!x) { mostrando = false; return; }
    mostrando = true;
    var btn = document.querySelector("[data-notif-btn]");
    var el = document.createElement("a"); el.className = "orl-notif-toast"; el.href = x.url || "#"; el.setAttribute("data-notif-id", x.id); el.setAttribute("role", "alert");
    el.innerHTML = '<span class="orl-notif-toast-ico"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg></span><span class="orl-notif-toast-txt"><strong></strong><span></span></span>';
    el.querySelector("strong").textContent = x.titulo || "Notificación"; el.querySelector(".orl-notif-toast-txt > span").textContent = x.mensaje || "";
    document.body.appendChild(el);
    var quieto = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    sonar();
    var entra = quieto || !el.animate ? null : el.animate([
      { transform: "scale(0) rotate(-720deg)", opacity: 0 },
      { transform: "scale(1.1) rotate(14deg)", opacity: 1, offset: 0.7 },
      { transform: "scale(1) rotate(0deg)", opacity: 1 }], { duration: 900, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });
    function salir() {
      if (!el.isConnected) return;
      var d = btn ? btn.getBoundingClientRect() : null, a = el.getBoundingClientRect();
      var dx = d ? d.left + d.width / 2 - (a.left + a.width / 2) : 0, dy = d ? d.top + d.height / 2 - (a.top + a.height / 2) : -200;
      function fin() { el.remove(); if (btn) sacudirCampana(); setTimeout(siguienteAviso, 250); }
      if (quieto || !el.animate) { fin(); return; }
      el.animate([
        { transform: "translate(0px,0px) scale(1) rotate(0deg)", opacity: 1 },
        { transform: "translate(" + (dx * 0.3) + "px," + (dy * 0.3 + 70) + "px) scale(.75) rotate(300deg)", opacity: 1, offset: 0.45 },
        { transform: "translate(" + (dx * 0.7) + "px," + (dy * 0.7 - 40) + "px) scale(.35) rotate(620deg)", opacity: .9, offset: 0.8 },
        { transform: "translate(" + dx + "px," + dy + "px) scale(.05) rotate(900deg)", opacity: .2 }], { duration: 1000, easing: "ease-in", fill: "forwards" }).onfinish = fin;
    }
    var espera = setTimeout(salir, 4200 + (quieto ? 0 : 900));
    el.addEventListener("click", function () { clearTimeout(espera); el.remove(); setTimeout(siguienteAviso, 100); });
  }
  function procesarNuevas(items) {
    var max = items.reduce(function (m, x) { return Math.max(m, x.id); }, 0);
    if (ultimoId === null) { ultimoId = max; guardarUltimo(); return; }       // primera carga de la sesión: solo se avisa de lo que llegue después
    var nuevas = items.filter(function (x) { return x.id > ultimoId && !x.leida; }).sort(function (a, b) { return a.id - b.id; });
    if (max > ultimoId) { ultimoId = max; guardarUltimo(); }
    if (nuevas.length) { cola = cola.concat(nuevas); if (!mostrando) siguienteAviso(); }
  }
  var sistema = window.orlSistema || { bien: function () {}, fallo: function () {}, sinSesion: function () {}, pide: function () {} };
  // Consulta con tiempo límite: mientras el servidor se reinicia puede dejar la petición esperando.
  async function pedir(url) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, 12000);
    try {
      sistema.pide();
      var r = await fetch(url, { credentials: "same-origin", headers: { Accept: "application/json" }, signal: c.signal });
      if (r.status === 401 || (r.redirected && /\/login$/.test(new URL(r.url).pathname))) { sistema.sinSesion(); return null; }
      if (r.status >= 502 && r.status <= 504) { sistema.fallo(); return null; }
      if (!r.ok) return null;
      var j = await r.json(); sistema.bien(j); return j;
    } catch (e) { if (!saliendo) sistema.fallo(); return null; }
    finally { clearTimeout(t); }
  }
  var pidiendo = false, saliendo = false;
  window.addEventListener("pagehide", function () { saliendo = true; });
  window.addEventListener("pageshow", function () { saliendo = false; });
  async function cargar(conLista) {
    if (pidiendo && !conLista) return;
    pidiendo = true;
    try {
      var j = await pedir("notificaciones/datos?n=" + (conLista ? 40 : 12));
      if (!j) return;
      pintarConteo(j.noLeidas); procesarNuevas(j.items);
      if (conLista) {
        var ul = document.querySelector("[data-notif-lista]"); if (!ul) return;
        ul.innerHTML = j.items.length ? j.items.map(function (x) {
          return '<li class="' + (x.leida ? "" : "orl-notif-nueva") + '"><a href="' + esc(x.url || "") + '" data-notif-id="' + x.id + '"><strong>' + esc(x.titulo) + '</strong>' + (x.mensaje ? '<span>' + esc(x.mensaje) + '</span>' : "") + '<small class="text-muted">' + esc(cuando(x.utc)) + '</small></a></li>';
        }).join("") : '<li class="orl-campana-vacia">No tiene notificaciones.</li>';
      }
    } catch (e) { /* se reintenta en la próxima consulta */ }
    finally { pidiendo = false; }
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
  document.addEventListener("visibilitychange", function () { if (!document.hidden && raiz()) cargar(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") cerrarTodo(null); });
  function iniciar() {
    if (!raiz()) { if (timer) { clearInterval(timer); timer = null; } return; }
    var cont = document.querySelector("[data-novedades]");
    if (cont) { var v = null; try { v = localStorage.getItem("orl.novedades.visto"); } catch (x) {} var p = document.querySelector("[data-nov-n]"); if (p) p.hidden = (v === cont.getAttribute("data-ultima")); }
    var n0 = document.querySelector("[data-notif-n]"); ultimoConteo = n0 && !n0.hidden ? parseInt(n0.textContent, 10) || 0 : 0;
    if (timer) clearInterval(timer);
    timer = setInterval(function () { if (!document.hidden) cargar(!document.querySelector("[data-notif-panel]").hidden); }, 4000);
    cargar(false);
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
