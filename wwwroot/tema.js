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
      if (i) { var ver = i.type === "password"; i.type = ver ? "text" : "password"; if (b.hasAttribute("data-icono")) { b.classList.toggle("orl-visible", ver); b.title = (ver ? "Ocultar" : "Mostrar") + " la contraseña"; b.setAttribute("aria-label", b.title); } else b.textContent = ver ? "Ocultar" : "Mostrar"; }
      return;
    }
    else if (t === "copiar") {
      var txt = b.getAttribute("data-texto"), avisar = function (m) { b.textContent = m; setTimeout(function () { b.textContent = "Copiar"; }, 2000); };
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { avisar("Copiado"); }, function () { avisar("No se pudo copiar"); });
      else avisar("No se pudo copiar");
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
  // Filtro de tablas por texto (data-filtro-tabla="#tabla") y «Elegir» un valor para un campo (data-elegir-usuario + data-destino).
  document.addEventListener("input", function (e) {
    var t = e.target, sel = t && t.getAttribute && t.getAttribute("data-filtro-tabla"); if (!sel) return;
    var q = t.value.trim().toLowerCase();
    Array.prototype.forEach.call(document.querySelectorAll(sel + " tbody tr"), function (tr) { tr.hidden = q && tr.textContent.toLowerCase().indexOf(q) < 0; });
  });
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-elegir-usuario]"); if (!b) return;
    var d = document.querySelector(b.getAttribute("data-destino")); if (!d) return;
    d.value = b.getAttribute("data-elegir-usuario"); d.focus(); d.scrollIntoView({ block: "center" });
  });
  // Listas que consultan solas al elegir una opción (data-autoenviar); el botón «Ver» queda para quien no use JavaScript.
  document.addEventListener("change", function (e) {
    var t = e.target; if (!t || !t.matches || !t.matches("select[data-autoenviar], input[type=date][data-autoenviar]") || !t.form) return;
    if (t.form.requestSubmit) t.form.requestSubmit(); else t.form.submit();
  });
  // Consulta del paciente por documento: al escribir el número (o salir del campo) se muestra una etiqueta con el nombre.
  (function () {
    var temporizador = null, ultima = "";
    function consultar(inp) {
      var et = document.querySelector(inp.getAttribute("data-paciente-etiqueta")), tipo = document.querySelector(inp.getAttribute("data-paciente-tipo"));
      if (!et) return;
      var num = inp.value.trim();
      if (num.length < 3) { et.hidden = true; et.textContent = ""; return; }
      var clave = (tipo ? tipo.value : "") + "|" + num; if (clave === ultima && !et.hidden) return; ultima = clave;
      et.hidden = false; et.className = "orl-pac-etiqueta"; et.textContent = "Consultando…";
      fetch("paciente/buscar-documento?tipo=" + encodeURIComponent(tipo ? tipo.value : "CC") + "&numero=" + encodeURIComponent(num), { credentials: "same-origin", headers: { Accept: "application/json" } })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (d) {
          if (inp.value.trim() !== num) return;
          if (d.encontrado) { et.className = "orl-pac-etiqueta orl-pac-ok"; et.textContent = "Paciente: " + d.nombre + " (" + d.documento + ")"; }
          else { et.className = "orl-pac-etiqueta orl-pac-no"; et.textContent = "No existe un paciente con ese documento."; }
        })
        .catch(function () { et.className = "orl-pac-etiqueta orl-pac-no"; et.textContent = "No se pudo consultar el paciente."; });
    }
    document.addEventListener("input", function (e) {
      var t = e.target; if (!t || !t.matches || !t.matches("input[data-paciente-doc]")) return;
      clearTimeout(temporizador); temporizador = setTimeout(function () { consultar(t); }, 350);
    });
    /* Lista de pacientes bajo el campo: Enter (aunque esté vacío) o escribir un nombre la muestra; al elegir se llenan tipo y número. */
    var lista = null, listaDe = null, idx = -1, tmrLista = null;
    function cerrarLista() { if (lista) { lista.remove(); lista = null; listaDe = null; idx = -1; } }
    function mostrarLista(inp) {
      var q = inp.value.trim();
      fetch("paciente/lista?q=" + encodeURIComponent(q), { credentials: "same-origin", headers: { Accept: "application/json" } })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (d) {
          if (inp.value.trim() !== q) return; cerrarLista();
          lista = document.createElement("ul"); lista.className = "orl-pac-lista list-group"; lista.setAttribute("role", "listbox"); listaDe = inp;
          if (!d.pacientes.length) { var v = document.createElement("li"); v.className = "list-group-item text-muted"; v.textContent = "No hay pacientes que coincidan."; lista.appendChild(v); }
          d.pacientes.forEach(function (p) {
            var li = document.createElement("li"); li.className = "list-group-item orl-pac-item"; li.setAttribute("role", "option"); li.tabIndex = -1;
            var n = document.createElement("strong"); n.textContent = p.nombre; var s = document.createElement("small"); s.className = "text-muted d-block"; s.textContent = p.tipo + " " + p.numero + (p.celular ? " · " + p.celular : "");
            li.appendChild(n); li.appendChild(s);
            li.addEventListener("mousedown", function (ev) { ev.preventDefault(); elegir(p); });
            lista.appendChild(li);
          });
          inp.parentNode.appendChild(lista);
        }).catch(function () { cerrarLista(); });
    }
    function elegir(p) {
      var inp = listaDe; if (!inp) return;
      var tipo = document.querySelector(inp.getAttribute("data-paciente-tipo")); if (tipo) tipo.value = p.tipo;
      inp.value = p.numero; cerrarLista(); inp.dispatchEvent(new Event("change", { bubbles: true })); consultar(inp);
    }
    document.addEventListener("keydown", function (e) {
      var t = e.target; if (!t || !t.matches || !t.matches("input[data-paciente-doc]")) return;
      if (e.key === "Enter") {
        if (lista && idx >= 0) { e.preventDefault(); var items = lista.querySelectorAll(".orl-pac-item"); if (items[idx]) items[idx].dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })); return; }
        if (!lista) { e.preventDefault(); mostrarLista(t); }
        else if (t.value.trim() === "") e.preventDefault();
      } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && lista) {
        e.preventDefault(); var its = lista.querySelectorAll(".orl-pac-item"); if (!its.length) return;
        idx = e.key === "ArrowDown" ? Math.min(idx + 1, its.length - 1) : Math.max(idx - 1, 0);
        Array.prototype.forEach.call(its, function (x, i) { x.classList.toggle("active", i === idx); });
      } else if (e.key === "Escape") cerrarLista();
    });
    document.addEventListener("input", function (e) {
      var t = e.target; if (!t || !t.matches || !t.matches("input[data-paciente-doc]")) return;
      idx = -1; clearTimeout(tmrLista);
      if (/[^0-9\s]/.test(t.value) && t.value.trim().length >= 2) tmrLista = setTimeout(function () { mostrarLista(t); }, 300); else cerrarLista();
    });
    document.addEventListener("click", function (e) { if (lista && !(e.target.closest && e.target.closest(".orl-pac-lista, input[data-paciente-doc]"))) cerrarLista(); });
    document.addEventListener("focusout", function (e) { var t = e.target; if (t && t.matches && t.matches("input[data-paciente-doc]")) consultar(t); });
    document.addEventListener("change", function (e) { var t = e.target; if (t && t.matches && t.matches("input[data-paciente-tipo-campo], #TipoId, #BTipoId")) { var n = document.querySelector("input[data-paciente-doc]"); if (n) consultar(n); } });
    function inicial() { Array.prototype.forEach.call(document.querySelectorAll("input[data-paciente-doc]"), function (i) { if (i.value.trim().length >= 3) consultar(i); }); }
    document.addEventListener("DOMContentLoaded", inicial);
    function enganchar() { if (window.Blazor && Blazor.addEventListener) Blazor.addEventListener("enhancednavigationend", inicial); else setTimeout(enganchar, 300); }
    enganchar();
  })();
  // Estado de carga general: el botón que envía muestra «Guardando…» (u otro texto) y no admite un segundo envío; los datos digitados no se tocan.
  (function () {
    var ocupado = null;
    function liberar() { if (!ocupado) return; var b = ocupado; ocupado = null; b.removeAttribute("aria-busy"); if (b.dataset.orlTxt && !b.querySelector("*")) b.textContent = b.dataset.orlTxt; }
    document.addEventListener("submit", function (e) { if (ocupado) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);   // sin envíos duplicados
    document.addEventListener("submit", function (e) {   // fase de burbuja: ya corrieron las validaciones de la página
      var f = e.target, b = e.submitter;
      if (!f || !b || e.defaultPrevented || f.getAttribute("method") !== "post" || b.hasAttribute("data-progreso")) return;
      ocupado = b; b.setAttribute("aria-busy", "true");
      if (!b.querySelector("*")) {
        b.dataset.orlTxt = b.textContent;
        var v = (b.value || "").toLowerCase(), t = b.dataset.ocupado || (/guardar/.test(v) ? "Guardando…" : /finalizar/.test(v) ? "Finalizando…" : /firmar/.test(v) ? "Firmando…" : /anular/.test(v) ? "Anulando…" : "Procesando…");
        setTimeout(function () { if (ocupado === b) b.textContent = t; }, 0);
      }
      setTimeout(liberar, 30000);
    }, false);
    window.addEventListener("pageshow", liberar);
    function enganchar() { if (window.Blazor && Blazor.addEventListener) Blazor.addEventListener("enhancednavigationend", liberar); else setTimeout(enganchar, 20); }   // pronto: si el primer envío terminara antes de engancharse, los siguientes quedarían bloqueados
    enganchar();
  })();
  // Selector de hora propio: la lista se desplaza con la rueda y también ARRASTRANDO con el mouse (el selector nativo del navegador solo admite la rueda).
  // Los campos son de texto «HH:MM» con data-hora (y data-paso en minutos): también se puede escribir la hora directamente.
  var horaPanel = null, horaInput = null;
  function p2(n) { return (n < 10 ? "0" : "") + n; }
  function normalizarHora(v) {
    var m = /^\s*(\d{1,2})(?::?(\d{2}))?\s*$/.exec(v || ""); if (!m) return null;
    var h = parseInt(m[1], 10), mi = m[2] ? parseInt(m[2], 10) : 0; if (h > 23 || mi > 59) return null; return p2(h) + ":" + p2(mi);
  }
  var finArrastre = 0;
  function cerrarHora() { if (horaPanel) { horaPanel.remove(); horaPanel = null; horaInput = null; } }
  function abrirHora(inp) {
    if (horaInput === inp && horaPanel) return;
    cerrarHora(); horaInput = inp;
    var paso = parseInt(inp.dataset.paso, 10) || 15, actual = normalizarHora(inp.value);
    var panel = document.createElement("div"); panel.className = "orl-hora-lista"; panel.setAttribute("role", "listbox"); panel.setAttribute("aria-label", "Elegir hora");
    for (var m = 0; m < 1440; m += paso) {
      var t = p2((m / 60) | 0) + ":" + p2(m % 60), b = document.createElement("button");
      b.type = "button"; b.className = "orl-hora-op" + (t === actual ? " activa" : ""); b.textContent = t; b.dataset.hora = t; b.setAttribute("role", "option"); panel.appendChild(b);
    }
    document.body.appendChild(panel); horaPanel = panel;
    var r = inp.getBoundingClientRect(), alto = Math.min(256, panel.scrollHeight);
    panel.style.minWidth = Math.max(r.width, 110) + "px"; panel.style.left = Math.max(4, r.left) + "px";
    panel.style.top = (r.bottom + alto + 8 > window.innerHeight && r.top > alto + 8 ? r.top - alto - 4 : r.bottom + 4) + "px";
    var objetivo = panel.querySelector(".activa") || panel.querySelector('[data-hora="08:00"]') || panel.firstChild;
    if (objetivo) panel.scrollTop = Math.max(0, objetivo.offsetTop - panel.clientHeight / 2 + objetivo.offsetHeight / 2);
    var y0 = 0, st0 = 0, arrastra = false, movio = false;
    panel.addEventListener("mousedown", function (e) { e.preventDefault(); arrastra = true; movio = false; y0 = e.clientY; st0 = panel.scrollTop; panel.classList.add("arrastrando"); });
    document.addEventListener("mousemove", function mv(e) {
      if (!horaPanel || horaPanel !== panel) { document.removeEventListener("mousemove", mv); return; }
      if (!arrastra) return; var dy = e.clientY - y0; if (Math.abs(dy) > 4) movio = true; if (movio) panel.scrollTop = st0 - dy;
    });
    document.addEventListener("mouseup", function up() { if (arrastra && movio) finArrastre = Date.now(); arrastra = false; panel.classList.remove("arrastrando"); if (!horaPanel || horaPanel !== panel) document.removeEventListener("mouseup", up); });
    panel.addEventListener("click", function (e) {
      var o = e.target.closest && e.target.closest(".orl-hora-op"); if (!o) return;
      if (movio) { movio = false; return; }     // fue un arrastre, no una elección
      inp.value = o.dataset.hora; inp.dispatchEvent(new Event("input", { bubbles: true })); inp.dispatchEvent(new Event("change", { bubbles: true })); cerrarHora(); inp.focus();
    });
  }
  document.addEventListener("focusin", function (e) { var t = e.target; if (t && t.matches && t.matches("input[data-hora]")) abrirHora(t); else if (horaPanel && !(t.closest && t.closest(".orl-hora-lista"))) cerrarHora(); });
  document.addEventListener("click", function (e) { if (Date.now() - finArrastre < 400) return; var t = e.target; if (t && t.matches && t.matches("input[data-hora]")) abrirHora(t); else if (horaPanel && !(t.closest && t.closest(".orl-hora-lista"))) cerrarHora(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" || e.key === "Tab") cerrarHora(); });
  document.addEventListener("focusout", function (e) { var t = e.target; if (t && t.matches && t.matches("input[data-hora]")) { var n = normalizarHora(t.value); if (n) t.value = n; } });
  window.addEventListener("resize", cerrarHora);
})();

/* Agendar cita: el horario disponible muestra solo los espacios del profesional elegido (cada opción trae «hora|profesional|consultorio») */
(function () {
  function filtrar(sel) {
    var dest = document.querySelector(sel.getAttribute("data-filtra-prof")); if (!dest || dest.tagName !== "SELECT") return;
    var prof = sel.value, primera = null;
    Array.prototype.forEach.call(dest.options, function (o) {
      var ok = !prof || o.value.split("|")[1] === prof;
      o.hidden = !ok; o.disabled = !ok;
      if (ok && !primera) primera = o;
    });
    var actual = dest.selectedOptions[0];
    if (!actual || actual.disabled) dest.value = primera ? primera.value : "";
    var vacio = !primera, form = dest.closest("form");
    dest.disabled = vacio;
    var aviso = document.getElementById("hora-sin-prof"); if (aviso) aviso.hidden = !vacio;
    var boton = form && form.querySelector("[data-agendar]"); if (boton) boton.disabled = vacio;
  }
  function todos() { Array.prototype.forEach.call(document.querySelectorAll("select[data-filtra-prof]"), filtrar); }
  document.addEventListener("change", function (e) { var t = e.target; if (t && t.matches && t.matches("select[data-filtra-prof]")) filtrar(t); });
  document.addEventListener("DOMContentLoaded", todos);
  function enganchar() { if (window.Blazor && Blazor.addEventListener) Blazor.addEventListener("enhancednavigationend", todos); else setTimeout(enganchar, 300); }
  enganchar();
  if (document.readyState !== "loading") todos();
})();

/* Avisos emergentes (popup): <div class="orl-toast" data-toast> se muestra arriba a la derecha, se cierra solo o con la X.
   Sin JavaScript queda visible como aviso fijo. */
(function () {
  function preparar(t) {
    if (t.getAttribute("data-listo")) return; t.setAttribute("data-listo", "1");
    var x = document.createElement("button"); x.type = "button"; x.className = "orl-toast-x"; x.setAttribute("aria-label", "Cerrar aviso"); x.innerHTML = "&times;";
    function cerrar() { t.classList.add("orl-toast-sale"); setTimeout(function () { t.remove(); }, 250); }
    x.addEventListener("click", cerrar); t.appendChild(x);
    if (!t.classList.contains("orl-toast-error")) setTimeout(cerrar, 6000); else { sonar(); marcarFaltantes(document); }
  }
  /* Un aviso que habla de algo faltante, inválido u obligatorio se muestra siempre en rojo y con sonido, aunque la pantalla lo haya marcado como informativo. */
  var MALO = /no se pudo|inv[a\u00E1]lid|debe |falta|ya existe|error|obligatori|requerid|rechaz|incorrect|supera|no coincide/i;
  var ctx = null;
  function sonar() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ctx = ctx || new AC(); if (ctx.state === "suspended") ctx.resume();
      [0, 0.17].forEach(function (d, i) {
        var o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + d;
        o.type = "sine"; o.frequency.value = i ? 440 : 660;
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.18, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15);
        o.connect(g); g.connect(ctx.destination); o.start(t0); o.stop(t0 + 0.16);
      });
    } catch (e) { }
  }
  window.orlSonidoError = sonar;
  /* Campos obligatorios vacíos: se marcan en rojo (y el primero recibe el foco). */
  function marcarFaltantes(raiz) {
    var primero = null;
    Array.prototype.forEach.call((raiz || document).querySelectorAll("input[required], select[required], textarea[required]"), function (c) {
      if (c.disabled || c.type === "hidden" || c.closest("[hidden]")) return;
      var vacio = c.type === "checkbox" ? !c.checked : !String(c.value || "").trim();
      c.classList.toggle("orl-falta", vacio); if (vacio && !primero) primero = c;
    });
    return primero;
  }
  document.addEventListener("input", function (e) { var c = e.target; if (c && c.classList && c.classList.contains("orl-falta") && String(c.value || "").trim()) c.classList.remove("orl-falta"); }, true);
  document.addEventListener("invalid", function (e) { var c = e.target; if (c && c.classList) { c.classList.add("orl-falta"); sonar(); } }, true);
  /* Los avisos de resultado de las pantallas (<div class="alert" data-aviso>) se muestran como popup. */
  function convertir(a) {
    var texto = a.textContent.trim(); if (!texto) return;
    var error = a.classList.contains("alert-danger") || a.classList.contains("alert-warning") || MALO.test(texto);
    var t = document.createElement("div");
    t.className = "orl-toast" + (error ? " orl-toast-error" : ""); t.setAttribute("data-toast", "");
    t.setAttribute("role", error ? "alert" : "status"); t.setAttribute("aria-live", error ? "assertive" : "polite");
    var ic = document.createElement("span"); ic.className = "orl-toast-icono"; ic.setAttribute("aria-hidden", "true"); ic.textContent = error ? "!" : "\u2713";
    var tx = document.createElement("div"); tx.className = "orl-toast-texto";
    var st = document.createElement("strong"); st.textContent = error ? (a.classList.contains("alert-warning") ? "Atención" : "No se pudo completar") : "Listo";
    var sp = document.createElement("span"); sp.textContent = texto; tx.appendChild(st); tx.appendChild(sp);
    t.appendChild(ic); t.appendChild(tx);
    a.parentNode.insertBefore(t, a); a.remove();
    if (error) { sonar(); marcarFaltantes(document); }
  }
  function todos() {
    Array.prototype.forEach.call(document.querySelectorAll(".alert[data-aviso]"), convertir);
    Array.prototype.forEach.call(document.querySelectorAll(".orl-toast[data-toast]"), preparar);
  }
  document.addEventListener("DOMContentLoaded", todos);
  function enganchar() { if (window.Blazor && Blazor.addEventListener) Blazor.addEventListener("enhancednavigationend", todos); else setTimeout(enganchar, 300); }
  enganchar();
  if (document.readyState !== "loading") todos();
})();

/* Tablero: los números de las tarjetas suben desde 0 (solo en pantalla, sin «reducir movimiento» y no en pruebas automáticas). */
(function () {
  var sin = (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) || navigator.webdriver;
  if (sin) document.documentElement.classList.add("orl-sin-anim");
  function contar(el) {
    if (sin || el.getAttribute("data-contado")) return; el.setAttribute("data-contado", "1");
    var txt = el.textContent.trim(); if (!/^\d{1,7}$/.test(txt)) return;
    var fin = parseInt(txt, 10); if (fin < 2) return;
    var ini = null, dur = Math.min(1100, 450 + fin * 6);
    el.textContent = "0";
    function paso(t) { if (ini === null) ini = t; var p = Math.min(1, (t - ini) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = String(Math.round(fin * e)); if (p < 1) requestAnimationFrame(paso); else el.textContent = String(fin); }
    requestAnimationFrame(paso);
  }
  function todos() { Array.prototype.forEach.call(document.querySelectorAll(".orl-kpis .orl-kpi-n"), contar); }
  document.addEventListener("DOMContentLoaded", todos);
  function enganchar() { if (window.Blazor && Blazor.addEventListener) Blazor.addEventListener("enhancednavigationend", todos); else setTimeout(enganchar, 300); }
  enganchar();
  if (document.readyState !== "loading") todos();
})();


/* Agenda: el campo «Paciente» filtra al escribir las citas visibles del día (Enter consulta en el servidor). */
(function () {
  function norm(t) { return (t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  document.addEventListener("input", function (e) {
    var t = e.target; if (!t || !t.matches || !t.matches("input[data-filtra-citas]")) return;
    var q = norm(t.value.trim());
    Array.prototype.forEach.call(document.querySelectorAll(t.getAttribute("data-filtra-citas")), function (li) { li.hidden = q !== "" && norm(li.textContent).indexOf(q) < 0; });
  });
})();

/* Formularios con data-enter-siguiente: Enter pasa al siguiente campo (no envía el formulario ni dispara «Finalizar»).
   En áreas de texto Enter sigue siendo salto de línea; Ctrl+Enter no se toca. */
(function () {
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" || e.defaultPrevented || e.ctrlKey || e.shiftKey || e.altKey || e.isComposing) return;
    var t = e.target; if (!t || t.tagName !== "INPUT") return;
    var tipo = (t.type || "").toLowerCase(); if (tipo === "submit" || tipo === "button" || tipo === "checkbox" || tipo === "radio" || tipo === "file") return;
    var f = t.form; if (!f || !f.hasAttribute("data-enter-siguiente")) return;
    e.preventDefault();
    var campos = Array.prototype.filter.call(f.elements, function (el) {
      if (el.disabled || el.readOnly || el.type === "hidden" || el.type === "submit" || el.type === "button" || el.type === "reset") return false;
      if (el.tabIndex < 0) return false;
      return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
    });
    var i = campos.indexOf(t);
    if (i >= 0 && i < campos.length - 1) { var s = campos[i + 1]; s.focus(); if (s.select && s.tagName === "INPUT") try { s.select(); } catch (x) { } }
  });
})();

/* Prescripción: la cantidad total y las indicaciones se calculan solas con dosis, vía, frecuencia (horas) y días.
   Si la persona edita a mano la cantidad o las indicaciones, se respeta y deja de recalcularse ese campo. */
(function () {
  function num(t) { // «1», «1,5», «1/2», «cada 8 horas» → número
    t = (t || "").toString().replace(",", ".");
    var f = t.match(/(\d+)\s*\/\s*(\d+)/); if (f && +f[2]) return +f[1] / +f[2];
    var m = t.match(/\d+(\.\d+)?/); return m ? parseFloat(m[0]) : NaN;
  }
  function grupo(el) { var i = el.id.lastIndexOf("_"); return i < 0 ? null : el.id.slice(i + 1); }
  function campo(pref, g) { return document.getElementById(pref + "_" + g); }
  function recalcular(g) {
    var d = campo("d", g), fr = campo("fr", g), dias = campo("dias", g), cant = campo("cant", g), ind = campo("ind", g), v = campo("v", g), f = campo("f", g);
    if (!d || !fr) return;
    var dosis = num(d.value), horas = num(fr.value), nd = num(dias && dias.value);
    if (cant && !cant.dataset.manual && dosis > 0 && horas > 0 && nd > 0) cant.value = String(Math.ceil(dosis * (24 / horas) * nd - 1e-9));
    if (ind && !ind.dataset.manual && d.value.trim() && fr.value.trim()) {
      var dtxt = d.value.trim(), forma = f ? f.value.trim().toLowerCase() : "";
      if (forma && /^[\d.,\/\s]+$/.test(dtxt)) dtxt += " " + forma;
      var via = v && v.value.trim() ? " por vía " + v.value.trim().toLowerCase() : "";
      var cada = /^[\d.,\s]+$/.test(fr.value.trim()) ? "cada " + fr.value.trim() + " horas" : fr.value.trim().toLowerCase();
      var dur = nd > 0 ? " durante " + nd + (nd === 1 ? " día" : " días") : "";
      var viaT = (v ? v.value : "").toUpperCase(), formaT = forma.toUpperCase(), verbo = "Tomar";
      if (/INTRAMUSC|INTRAVEN|SUBCUT|INTRADERM|PARENTERAL|T[O\u00D3]PIC|CUT[A\u00C1]NE|TRANSD[E\u00C9]RM|RECTAL|VAGINAL|OFT[A\u00C1]LM|[O\u00D3]TIC|NASAL/.test(viaT) || /AMPOLLA|VIAL|JERINGA|INYECT|CREMA|UNG[U\u00DC]ENTO|POMADA|GEL|LOCI[O\u00D3]N|PARCHE|SUPOSITORIO|[O\u00D3]VULO|COLIRIO/.test(formaT)) verbo = "Aplicar";
      if (/INHAL/.test(viaT) || /INHALA/.test(formaT)) verbo = "Inhalar";
      ind.value = verbo + " " + dtxt + via + " " + cada + dur + ".";
    }
  }
  // Al editar un medicamento guardado: si su cantidad o sus indicaciones no son las que se calculan solas, las escribió la persona y se respetan.
  document.addEventListener("focusin", function (e) {
    var t = e.target; if (!t || !t.id || !/^(n|mc|c|d|fr|dias|v|f)_\d+$/.test(t.id)) return;
    var g = grupo(t), cs = [campo("cant", g), campo("ind", g)].filter(function (c) { return c && c.dataset.guardado; }); if (!cs.length) return;
    var antes = cs.map(function (c) { delete c.dataset.guardado; return c.value; });
    recalcular(g);
    cs.forEach(function (c, i) { if (c.value !== antes[i]) { c.value = antes[i]; if (antes[i].trim()) c.dataset.manual = "1"; } });
  });
  document.addEventListener("input", function (e) {
    var t = e.target; if (!t || !t.id || !/^(d|fr|dias|v|f|cant|ind)_\d+$/.test(t.id)) return;
    var g = grupo(t);
    if (/^(cant|ind)_/.test(t.id)) { if (e.isTrusted) { if (t.value.trim() === "") delete t.dataset.manual; else t.dataset.manual = "1"; recalcular(g); } return; }
    recalcular(g);
  });
  document.addEventListener("change", function (e) { var t = e.target; if (t && t.id && /^(d|fr|dias|v|f)_\d+$/.test(t.id)) recalcular(grupo(t)); });
})();

/* Título de página como banner: al primer <h1> del contenido (o a su cabecera) se le pone la clase orl-banner. */
(function () {
  function banner() {
    var c = document.getElementById("contenido"); if (!c) return;
    var h = c.querySelector("h1"); if (!h || h.closest(".orl-dashboard-head, .orl-at-head, .orl-banner, .orl-no-banner, dialog")) return;
    var cont = h.closest(".orl-page-head, .orl-section-head") || h;
    cont.classList.add("orl-banner");
  }
  document.addEventListener("DOMContentLoaded", banner);
  function enganchar() { if (window.Blazor && Blazor.addEventListener) Blazor.addEventListener("enhancednavigationend", banner); else setTimeout(enganchar, 300); }
  enganchar();
  if (document.readyState !== "loading") banner();
})();

/* Ventanas emergentes estándar: <dialog class="orl-dialogo" data-modal>. Se abren con [data-abrir="#id"], se cierran con [data-cerrar],
   la tecla Esc o un clic fuera. Si el servidor la entrega con «open» (p. ej. tras un error al guardar) se convierte en modal. */
(function () {
  function abrir(d) { if (!d || d.open && d.matches(":modal")) return; if (d.open) d.close(); if (d.showModal) { d.showModal(); var f = d.querySelector("input:not([type=hidden]), select, textarea"); if (f) f.focus(); } else d.setAttribute("open", ""); }
  function cerrar(d) {
    if (!d || !d.open) return;
    var sin = (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) || navigator.webdriver;
    if (sin) { d.close(); return; }
    if (d.classList.contains("orl-saliendo")) return;
    d.classList.add("orl-saliendo");
    var fin = function () { d.classList.remove("orl-saliendo"); if (d.open) d.close(); };
    d.addEventListener("animationend", fin, { once: true });
    setTimeout(fin, 400);
  }
  document.addEventListener("cancel", function (e) { var d = e.target; if (d && d.matches && d.matches("dialog[data-modal]")) { e.preventDefault(); cerrar(d); } }, true);
  function preparar() { Array.prototype.forEach.call(document.querySelectorAll("dialog[data-modal][open]"), function (d) { if (!d.matches(":modal")) abrir(d); }); }
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var a = t.closest("[data-abrir]"); if (a) { var d = document.querySelector(a.getAttribute("data-abrir")); if (d && d.showModal) { e.preventDefault(); abrir(d); } return; }
    var sg = t.closest("[data-siguiente]"); if (sg) { var dsg = sg.closest("dialog"), nx = document.querySelector(sg.getAttribute("data-siguiente")); if (dsg) dsg.close(); if (nx && nx.showModal) abrir(nx); return; }
    var c = t.closest("[data-cerrar]"); if (c) { var dd = c.closest("dialog"); if (dd) cerrar(dd); return; }
    if (t.tagName === "DIALOG" && t.hasAttribute("data-modal")) { var r = t.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) cerrar(t); }
  });
  document.addEventListener("DOMContentLoaded", preparar);
  function enganchar() { if (window.Blazor && Blazor.addEventListener) Blazor.addEventListener("enhancednavigationend", preparar); else setTimeout(enganchar, 300); }
  enganchar();
  if (document.readyState !== "loading") preparar();
})();

/* Botón que además abre WhatsApp con el mensaje escrito: [data-wa="enlace"]; si indica una casilla con [data-wa-si="#id"], solo cuando está marcada. Se abre en el mismo clic para que el navegador no lo bloquee. */
document.addEventListener("click", function (e) {
  var b = e.target && e.target.closest && e.target.closest("[data-wa]"); if (!b || b.disabled) return;
  var si = b.getAttribute("data-wa-si"), c = si && document.querySelector(si);
  if ((!si || (c && c.checked)) && b.getAttribute("data-wa").indexOf("https://wa.me/") === 0) window.open(b.getAttribute("data-wa"), "_blank", "noopener");
}, true);

/* Si el formulario de una ventana emergente devuelve un error, la ventana se vuelve a abrir para corregirlo; si se guardó bien, queda cerrada. */
(function () {
  var CLAVE = "orl-dlg-enviado";
  document.addEventListener("submit", function (e) {
    var d = e.target && e.target.closest && e.target.closest("dialog[data-modal]");
    try { if (d && d.id) sessionStorage.setItem(CLAVE, d.id); } catch (x) { }
  }, true);
  function revisar() {
    var id; try { id = sessionStorage.getItem(CLAVE); sessionStorage.removeItem(CLAVE); } catch (x) { return; }
    if (!id) return;
    var d = document.getElementById(id); if (!d || !d.showModal || d.open) return;
    var avisos = Array.prototype.slice.call(document.querySelectorAll(".orl-toast, .alert[data-aviso], .alert-danger"));
    var malo = avisos.some(function (a) { return a.classList.contains("orl-toast-error") || a.classList.contains("alert-danger") || /no se pudo|inv[aá]lid|debe |falta|ya existe|error|obligatori|requerid|rechaz/i.test(a.textContent); });
    if (malo) d.showModal();
  }
  setTimeout(function () { document.addEventListener("DOMContentLoaded", revisar); if (document.readyState !== "loading") revisar(); }, 0);
  function enganchar() { if (window.Blazor && Blazor.addEventListener) Blazor.addEventListener("enhancednavigationend", function () { setTimeout(revisar, 50); }); else setTimeout(enganchar, 300); }
  enganchar();
})();

/* Campos de maestros (data-mayus): se escriben en MAYÚSCULAS aunque el teclado esté en minúsculas (se conserva la posición del cursor). */
(function () {
  function mayus(el) {
    var v = el.value, u = v.toLocaleUpperCase("es"); if (v === u) return;
    var a = el.selectionStart, b = el.selectionEnd; el.value = u;
    try { el.setSelectionRange(a, b); } catch (x) { }
  }
  document.addEventListener("input", function (e) { if (e.target && e.target.matches && e.target.matches("input[data-mayus]")) mayus(e.target); }, true);
  document.addEventListener("submit", function (e) { Array.prototype.forEach.call(e.target.querySelectorAll ? e.target.querySelectorAll("input[data-mayus]") : [], mayus); }, true);
})();

/* Aplicación instalable (PWA): registra el service worker de la empresa y ofrece «Instalar app» cuando el navegador lo permite
   (en iPhone/iPad se muestra una guía: Compartir → Añadir a pantalla de inicio). */
(function () {
  var base = document.baseURI.replace(/[^/]*$/, '');
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', function () { navigator.serviceWorker.register(base + 'sw.js', { scope: base }).catch(function () { }); });
  }
  var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  if (standalone) { document.documentElement.classList.add('orl-app'); return; }
  var evento = null, boton = null;
  function quitar() { if (boton) { boton.remove(); boton = null; } }
  function poner(texto, alClic) {
    if (boton || document.querySelector('.orl-instalar')) return;
    boton = document.createElement('button'); boton.type = 'button'; boton.className = 'orl-instalar';
    boton.innerHTML = '<span aria-hidden="true">⬇</span> ' + texto;
    boton.addEventListener('click', alClic);
    var cerrar = document.createElement('span'); cerrar.className = 'orl-instalar-x'; cerrar.setAttribute('role', 'button'); cerrar.setAttribute('aria-label', 'Ocultar'); cerrar.textContent = '×';
    cerrar.addEventListener('click', function (e) { e.stopPropagation(); try { localStorage.setItem('orl-instalar-oculto', String(Date.now())); } catch (x) { } quitar(); });
    boton.appendChild(cerrar); document.body.appendChild(boton);
  }
  function oculto() { try { var t = parseInt(localStorage.getItem('orl-instalar-oculto') || '0', 10); return t && Date.now() - t < 14 * 86400000; } catch (x) { return false; } }
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); evento = e; if (oculto()) return;
    poner('Instalar app', function () { if (!evento) return; evento.prompt(); evento.userChoice.finally(function () { evento = null; quitar(); }); });
  });
  window.addEventListener('appinstalled', quitar);
  var ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
  if (ios && !oculto()) {
    window.addEventListener('load', function () {
      poner('Instalar app', function () { alert('Para instalar la aplicación:\n1. Toque el botón Compartir de Safari.\n2. Elija «Añadir a pantalla de inicio».'); });
    });
  }
})();


/* Confirmación antes de acciones destructivas: <button data-confirmar="¿Pregunta?" data-confirmar-si="Texto del botón">. Muestra una ventana y solo envía si se confirma. */
(function () {
  if (window.__orlConfirmar) return; window.__orlConfirmar = true;
  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest && e.target.closest("button[data-confirmar]");
    if (!b) return;
    var form = b.form; if (!form) return;
    e.preventDefault(); e.stopImmediatePropagation();
    var d = document.createElement("dialog"); d.className = "orl-dialogo"; d.setAttribute("data-modal", ""); d.setAttribute("aria-labelledby", "orl-conf-t");
    var h = document.createElement("div"); h.className = "orl-dialogo-cab";
    var t = document.createElement("h2"); t.id = "orl-conf-t"; t.className = "h5 m-0"; t.textContent = "Confirmar"; h.appendChild(t);
    var c = document.createElement("div"); c.className = "orl-dialogo-cuerpo"; var p = document.createElement("p"); p.className = "mb-0"; p.textContent = b.getAttribute("data-confirmar"); c.appendChild(p);
    var pie = document.createElement("div"); pie.className = "orl-dialogo-pie";
    var no = document.createElement("button"); no.type = "button"; no.className = "btn btn-outline-secondary"; no.textContent = "Cancelar";
    var si = document.createElement("button"); si.type = "button"; si.className = "btn btn-danger"; si.textContent = b.getAttribute("data-confirmar-si") || "Confirmar";
    pie.appendChild(no); pie.appendChild(si); d.appendChild(h); d.appendChild(c); d.appendChild(pie); document.body.appendChild(d);
    function cerrar() { d.close(); d.remove(); }
    no.addEventListener("click", cerrar);
    d.addEventListener("cancel", function () { setTimeout(function () { d.remove(); }, 0); });
    si.addEventListener("click", function () { cerrar(); form.requestSubmit(b); });
    d.showModal(); no.focus();
  }, true);
})();

/* Menú «Más» (details.orl-mas): se coloca con position:fixed junto al botón para que no lo recorte la tabla; se cierra al hacer clic fuera, al desplazar o al abrir otro. */
(function () {
  function colocar(d) {
    var m = d.querySelector(".orl-mas-menu"), s = d.querySelector("summary"); if (!m || !s) return;
    var r = s.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
    var izq = Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8));
    var abajo = r.bottom + 4, top = (abajo + h > window.innerHeight - 8 && r.top - h - 4 > 8) ? r.top - h - 4 : abajo;
    m.style.left = izq + "px"; m.style.top = top + "px";
  }
  function cerrarTodos(salvo) { Array.prototype.forEach.call(document.querySelectorAll("details.orl-mas[open]"), function (d) { if (d !== salvo) d.removeAttribute("open"); }); }
  document.addEventListener("toggle", function (e) { var d = e.target; if (d && d.matches && d.matches("details.orl-mas") && d.open) { cerrarTodos(d); colocar(d); } }, true);
  document.addEventListener("click", function (e) { var d = e.target.closest && e.target.closest("details.orl-mas"); cerrarTodos(d); });
  window.addEventListener("scroll", function () { cerrarTodos(null); }, true);
  window.addEventListener("resize", function () { cerrarTodos(null); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") cerrarTodos(null); });
})();

/* Tipos de cita por especialidad: <select data-filtra-tipos="#Tipo"> (profesionales con data-esp) deja en el select de tipos solo los de su especialidad
   (los tipos sin especialidad sirven para todos). El servidor lo vuelve a validar. */
(function () {
  function aplicar(prof) {
    var t = document.querySelector(prof.getAttribute("data-filtra-tipos")); if (!t) return;
    var o = prof.options[prof.selectedIndex], esp = o ? (o.getAttribute("data-esp") || "").trim().toLowerCase() : "", elegido = null;
    Array.prototype.forEach.call(t.options, function (op) {
      var e = (op.getAttribute("data-esp") || "").trim().toLowerCase(), ok = !e || e === esp;
      op.hidden = !ok; op.disabled = !ok;
      if (ok && !elegido) elegido = op;
    });
    var actual = t.options[t.selectedIndex];
    if (actual && actual.disabled && elegido) t.value = elegido.value;
  }
  function init() { Array.prototype.forEach.call(document.querySelectorAll("select[data-filtra-tipos]"), function (p) { aplicar(p); p.addEventListener("change", function () { aplicar(p); }); }); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  document.addEventListener("enhancedload", init);
})();

/* Fecha y hora actuales por defecto: input[data-ahora="fecha"] y input[data-ahora="hora"] (hora redondeada hacia arriba a 5 min) se llenan con la hora de Colombia si están vacíos. */
(function () {
  function p2(n) { return (n < 10 ? "0" : "") + n; }
  function init() {
    var d = new Date(Date.now() + (new Date().getTimezoneOffset() - 300) * 60000), m = Math.ceil(d.getMinutes() / 5) * 5; if (m === 60) { d.setHours(d.getHours() + 1); m = 0; }
    Array.prototype.forEach.call(document.querySelectorAll("input[data-ahora]"), function (i) {
      if (i.value) return;
      i.value = i.getAttribute("data-ahora") === "fecha" ? d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()) : p2(d.getHours()) + ":" + p2(m);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  document.addEventListener("enhancedload", init);
})();

/* Cancelar cita: al elegir «Crear un motivo nuevo…» se muestran código (consecutivo, solo lectura) y nombre. */
(function () {
  document.addEventListener("change", function (e) {
    var sel = e.target && e.target.closest && e.target.closest("select[data-motivo-sel]"); if (!sel) return;
    var box = sel.parentElement.querySelector("[data-motivo-nuevo]"); if (box) box.hidden = sel.value !== "nuevo";
  });
})();

/* Finalizar atención: mensaje central «Validando datos obligatorios…» y, si faltan datos, lista de chequeo emergente. */
(function () {
  var ver = null, desde = 0;
  function quitarValidando() {
    if (!ver) return; var v = ver; ver = null;
    var espera = Math.max(0, 800 - (Date.now() - desde));
    setTimeout(function () { try { v.close(); } catch (x) { } v.remove(); abrirAuto(); }, espera);
  }
  document.addEventListener("submit", function (e) {
    var b = e.submitter; if (!b || b.name !== "Accion" || b.value !== "finalizar" || e.defaultPrevented) return;
    if (ver) return;
    ver = document.createElement("dialog"); ver.className = "orl-modal orl-validando"; ver.setAttribute("role", "status"); ver.setAttribute("aria-live", "polite");
    ver.innerHTML = '<div class="orl-validando-spin" aria-hidden="true"></div><p class="h5 mb-0">Validando datos obligatorios…</p>';
    ver.addEventListener("cancel", function (ev) { ev.preventDefault(); });
    document.body.appendChild(ver); desde = Date.now();
    if (ver.showModal) ver.showModal(); else ver.setAttribute("open", "");
    setTimeout(quitarValidando, 20000);
  });
  function abrirAuto() {
    var d = document.querySelector("dialog[data-autoabrir]:not([data-abierto])"); if (!d || ver) return;
    d.setAttribute("data-abierto", "1");
    function ir() {
      if (window.orlMostrarSeccion) window.orlMostrarSeccion(d.dataset.primera);
      var s = document.getElementById(d.dataset.primera), c = d.dataset.campo && document.getElementById(d.dataset.campo);
      if (!c) { if (s) s.scrollIntoView({ block: "start" }); return; }
      for (var p = c.parentElement; p; p = p.parentElement) if (p.tagName === "DETAILS") p.open = true;   // si el campo está en un grupo plegado, se abre
      c.scrollIntoView({ block: "center" }); c.focus({ preventScroll: true });
      c.classList.add("orl-campo-falta"); setTimeout(function () { c.classList.remove("orl-campo-falta"); }, 4000);
    }
    d.addEventListener("close", ir);
    Array.prototype.forEach.call(d.querySelectorAll("[data-cerrar-modal]"), function (a) { a.addEventListener("click", function (e) { e.preventDefault(); d.dataset.primera = a.getAttribute("href").split("#")[1]; d.dataset.campo = a.dataset.campo || ""; d.close(); }); });
    if (d.showModal && !d.open) d.showModal();
  }
  function alCargar() { if (ver) quitarValidando(); else abrirAuto(); }
  document.addEventListener("DOMContentLoaded", alCargar);
  document.addEventListener("enhancedload", alCargar);
  function enganchar() { if (window.Blazor && Blazor.addEventListener) Blazor.addEventListener("enhancednavigationend", alCargar); else setTimeout(enganchar, 300); }
  enganchar();
  if (document.readyState !== "loading") alCargar();
})();

/* Tras guardar los permisos de un rol, la página se queda en ese rol (abierto y a la vista). */
(function () {
  "use strict";
  function irAlRol() {
    var d = document.querySelector("details[data-recien='1']");
    if (!d) return;
    d.open = true;
    setTimeout(function () { d.scrollIntoView({ block: "start" }); }, 0);
  }
  document.addEventListener("DOMContentLoaded", irAlRol);
  window.addEventListener("load", function () { if (window.Blazor && Blazor.addEventListener) Blazor.addEventListener("enhancedload", irAlRol); });
})();

// Reordenar secciones con el ratón: sólo se puede arrastrar desde el asa ⠿ (así los campos de texto siguen seleccionables)
(function () {
  document.addEventListener('mousedown', function (e) {
    var asa = e.target.closest && e.target.closest('.orl-asa');
    var caja = asa && asa.closest('.orl-orden');
    if (caja) caja.setAttribute('draggable', 'true');
  });
  document.addEventListener('dragstart', function (e) {
    var caja = e.target.closest && e.target.closest('.orl-orden');
    if (caja && e.dataTransfer) { e.dataTransfer.setData('text/plain', caja.getAttribute('data-seccion') || ''); e.dataTransfer.effectAllowed = 'move'; }
  });
  document.addEventListener('dragend', function () {
    document.querySelectorAll('.orl-orden[draggable]').forEach(function (c) { c.removeAttribute('draggable'); });
  });
  document.addEventListener('mouseup', function () {
    document.querySelectorAll('.orl-orden[draggable]').forEach(function (c) { c.removeAttribute('draggable'); });
  });
})();

/* Botón que muestra u oculta un <details>: [data-alternar-det="#id"] con data-txt-abierto / data-txt-cerrado. */
document.addEventListener("click", function (e) {
  var b = e.target.closest && e.target.closest("[data-alternar-det]"); if (!b) return;
  var d = document.querySelector(b.getAttribute("data-alternar-det")); if (!d) return;
  d.open = !d.open;
  b.textContent = d.open ? b.getAttribute("data-txt-abierto") : b.getAttribute("data-txt-cerrado");
  if (d.open) d.scrollIntoView({ block: "nearest" });
});
document.addEventListener("toggle", function (e) {
  var d = e.target; if (!d || !d.id) return;
  var b = document.querySelector('[data-alternar-det="#' + d.id + '"]'); if (!b) return;
  b.textContent = d.open ? b.getAttribute("data-txt-abierto") : b.getAttribute("data-txt-cerrado");
}, true);

/* Volver al paciente: la atención (?desde=…) y la cuenta (?pac=…) recuerdan de dónde se abrieron. Sus pantallas internas (exploración, audiometría, factura, recibo…) enlazan de vuelta sin ese dato: aquí se les agrega. Solo dura en esta pestaña. */
(function () {
  if (window.__orlVolver) return; window.__orlVolver = true;
  var REGLAS = [
    { principal: /\/atencion\/(\d+)$/, internas: /\/(atencion\/\d+\/|audiometria\/|paciente\/\d+\/audiometrias)/, dato: "desde" },
    { principal: /\/facturacion\/(\d+)$/, internas: /\/(facturacion\/\d+$|factura\/|recibo\/)/, dato: "pac" }
  ];
  function clave(r, id) { return "orl-volver-" + r.dato + "-" + id; }
  function recordar() {
    try {
      REGLAS.forEach(function (r) {
        var m = location.pathname.match(r.principal); if (!m) return;
        var v = new URLSearchParams(location.search).get(r.dato);
        if (v) sessionStorage.setItem(clave(r, m[1]), v); else sessionStorage.removeItem(clave(r, m[1]));
      });
    } catch (e) { /* sin almacenamiento: se vuelve a la lista general */ }
  }
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest && e.target.closest("a[href]"); if (!a || a.origin !== location.origin) return;
    recordar();
    try {
      REGLAS.forEach(function (r) {
        var m = a.pathname.match(r.principal); if (!m || !r.internas.test(location.pathname)) return;
        var v = sessionStorage.getItem(clave(r, m[1])); if (!v) return;
        var u = new URL(a.href); if (u.searchParams.has(r.dato)) return;
        u.searchParams.set(r.dato, v); a.href = u.href;
      });
    } catch (x) { /* se sigue el enlace como estaba */ }
  }, true);
})();
