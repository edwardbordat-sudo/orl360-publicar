/* Informa a quien está trabajando que la aplicación se va a actualizar, se está reiniciando, ya se actualizó o que su sesión se cerró (y por qué).
   Nunca recarga ni saca a la persona por su cuenta: lo escrito sigue en pantalla. Lo alimenta la consulta periódica de campana.js. */
(function () {
  "use strict";
  var s = { arranque: null, fallos: 0, caida: false, nueva: null, reinicio: false, sesion: true, motivo: "", aviso: null, hasta: 0, visto: "", clave: "" };
  function el(tag, clase, texto) { var e = document.createElement(tag); if (clase) e.className = clase; if (texto) e.textContent = texto; return e; }
  function boton(texto, clase, f) { var b = el("button", "btn btn-sm " + clase, texto); b.type = "button"; b.addEventListener("click", f); return b; }
  function falta() { return Math.max(0, Math.ceil((s.hasta - Date.now()) / 1000)); }
  function reloj() { var t = falta(); return t > 0 ? Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0") : ""; }

  // Un solo aviso a la vez, por importancia.
  function actual() {
    if (!s.sesion) return { clave: "sesion", tipo: "grave", titulo: "Su sesión se cerró", texto: s.motivo + " Lo que ve en pantalla ya no se puede guardar: copie lo que le falte e ingrese de nuevo.", botones: [["Ingresar de nuevo", "btn-primary", irAIngreso]] };
    if (s.caida) return navigator.onLine === false
      ? { clave: "sinred", tipo: "grave", titulo: "Sin conexión a internet", texto: "No cierre esta ventana: lo que escribió sigue aquí. Podrá continuar cuando vuelva la conexión." }
      : { clave: "caida", tipo: "grave", titulo: "La aplicación no responde: se está actualizando o reiniciando", texto: "Espere un momento y no cierre esta ventana: lo que escribió sigue aquí. Le avisaremos cuando pueda continuar.", espera: true };
    if (s.nueva) return { clave: "nueva" + s.nueva, tipo: "listo", titulo: "La aplicación se actualizó a la versión " + s.nueva, texto: "Su sesión sigue abierta. Guarde lo que esté haciendo y recargue la página para usar la versión nueva.", botones: [["Recargar ahora", "btn-primary", function () { location.reload(); }], ["Más tarde", "btn-outline-secondary", function () { s.nueva = null; pintar(); }]] };
    if (s.reinicio) return { clave: "reinicio", tipo: "listo", titulo: "La aplicación se reinició", texto: "Su sesión sigue abierta: puede continuar.", botones: [["Entendido", "btn-outline-secondary", function () { s.reinicio = false; pintar(); }]] };
    if (s.aviso) {
      var t = falta(), etapa = t <= 0 ? "ya" : t <= 60 ? "minuto" : "previo", id = s.aviso.id + etapa;
      var corto = s.visto === id;
      return { clave: "aviso" + id + (corto ? "c" : "") + (s.aviso.texto || ""), tipo: "aviso", corto: corto, cuenta: t > 0,
        titulo: t > 0 ? "La aplicación se va a actualizar en" : "La actualización está por comenzar",
        texto: corto ? "" : (s.aviso.texto ? s.aviso.texto + (/[.!?]$/.test(s.aviso.texto) ? " " : ". ") : "") + (t > 0 ? "Guarde y termine lo que está haciendo. Durante la actualización no podrá usarla por unos minutos." : "Guarde ahora y no empiece registros nuevos. Es posible que deba ingresar otra vez."),
        botones: corto ? null : [["Entendido", "btn-outline-secondary", function () { s.visto = id; pintar(); }]] };
    }
    return null;
  }
  function irAIngreso() { location.href = "login"; }
  function pintar() {
    var a = actual(), caja = document.getElementById("orl-sistema");
    if (!a) { if (caja) caja.remove(); s.clave = ""; return; }
    if (!caja || s.clave !== a.clave) {
      if (caja) caja.remove();
      s.clave = a.clave;
      caja = el("div", "orl-sistema orl-sistema-" + a.tipo + (a.corto ? " orl-sistema-corto" : "")); caja.id = "orl-sistema";
      caja.setAttribute("role", a.tipo === "listo" || a.corto ? "status" : "alert");
      if (a.espera) { var g = el("span", "orl-sistema-giro"); g.setAttribute("aria-hidden", "true"); caja.appendChild(g); }
      var cuerpo = el("div", "orl-sistema-cuerpo"), tit = el("strong", "", a.titulo);
      if (a.cuenta) { var c = el("span", "orl-sistema-cuenta", " " + reloj()); c.setAttribute("aria-live", "off"); tit.appendChild(c); }
      cuerpo.appendChild(tit); if (a.texto) cuerpo.appendChild(el("span", "", a.texto));
      caja.appendChild(cuerpo);
      (a.botones || []).forEach(function (b) { caja.appendChild(boton(b[0], b[1], b[2])); });
      document.body.appendChild(caja);
    }
    var cu = caja.querySelector(".orl-sistema-cuenta"); if (cu) { var r = " " + reloj(); if (cu.textContent !== r) cu.textContent = r; }
  }
  function resaltar() { pintar(); var c = document.getElementById("orl-sistema"); if (!c) return; c.classList.remove("orl-sistema-llama"); void c.offsetWidth; c.classList.add("orl-sistema-llama"); }

  window.orlSistema = {
    bien: function (j) {
      s.fallos = 0; s.caida = false;
      if (!j.sistema) { pintar(); return; }
      if (s.arranque && s.arranque !== j.sistema.arranque) { if (s.version !== j.sistema.version) s.nueva = j.sistema.version; else s.reinicio = true; }
      if (!s.sesion) { s.sesion = true; if (!s.nueva) s.nueva = j.sistema.version; }      // ingresó de nuevo en otra pestaña: esta página debe recargarse
      s.arranque = j.sistema.arranque; s.version = j.sistema.version;
      s.aviso = j.sistema.aviso || null; if (s.aviso) s.hasta = Date.now() + s.aviso.segundos * 1000;
      pintar();
    },
    fallo: function () { s.fallos++; if (s.fallos >= 2 || navigator.onLine === false) s.caida = true; pintar(); },
    sinSesion: function () {
      if (!s.sesion) return;
      fetch("health", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (h) {
        if (!h) { window.orlSistema.fallo(); return; }
        s.fallos = 0; s.caida = false; s.sesion = false;
        s.motivo = s.arranque && h.arranque !== s.arranque
          ? (h.version !== s.version ? "La aplicación se actualizó a la versión " + h.version + "." : "La aplicación se reinició.")
          : "Pasó mucho tiempo sin actividad o la sesión se cerró desde otro lugar.";
        pintar();
      });
    }
  };
  // Sin servidor o sin sesión, enviar un formulario o cambiar de página haría perder lo escrito: se detiene y se señala el aviso.
  window.addEventListener("submit", function (e) { if ((s.caida || !s.sesion)) { e.preventDefault(); e.stopImmediatePropagation(); resaltar(); } }, true);
  window.addEventListener("click", function (e) {
    if (!s.caida || !e.target.closest) return;
    var a = e.target.closest("a[href]"); if (!a || a.target === "_blank" || a.origin !== location.origin || (a.hash && a.pathname === location.pathname)) return;
    e.preventDefault(); e.stopImmediatePropagation(); resaltar();
  }, true);
  window.addEventListener("offline", function () { if (document.querySelector("[data-notif]")) { s.caida = true; pintar(); } });
  setInterval(function () { if (s.clave || s.aviso) pintar(); }, 1000);
})();
