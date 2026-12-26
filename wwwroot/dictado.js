/* Escuchar la consulta (transcripción por voz) con el reconocimiento de voz del navegador (Web Speech API).
   - No se guarda audio; el texto vive solo en pantalla hasta que el médico lo agrega al relato de enfermedad actual.
   - Cada frase queda marcada como «Paciente» o «Médico» según el rol elegido; se puede corregir tocando la etiqueta o editando el texto. */
(function () {
  "use strict";
  var root = document.getElementById("orl-dic"); if (!root) return;
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var ok = document.getElementById("orl-dic-ok"), ini = document.getElementById("orl-dic-ini"), estado = document.getElementById("orl-dic-estado"),
      lista = document.getElementById("orl-dic-lista"), bPac = document.getElementById("orl-dic-agregar-pac"),
      limpiar = document.getElementById("orl-dic-limpiar"), enf = document.getElementById("Enfermedad");
  var nombres = { paciente: root.getAttribute("data-paciente") || "", medico: root.getAttribute("data-medico") || "" };
  var etiqueta = { paciente: "Paciente", medico: "Médico" };
  var lineas = [], rec = null, escuchando = false, interino = null;
  function msg(t) { estado.textContent = t || ""; ventMsg.textContent = t || ""; }
  var alt = document.getElementById("orl-dic-alt");
  function pintaAlt() {
    if (!alt) return; var r = rol();
    alt.className = "orl-dic-alt orl-dic-alt-" + r;
    alt.querySelector(".orl-dic-alt-txt").textContent = r === "paciente" ? "Habla el paciente" : "Habla el médico";
    alt.querySelector(".orl-dic-alt-pista").textContent = r === "paciente" ? " · toque para pasar al médico" : " · toque para pasar al paciente";
  }
  if (alt) alt.addEventListener("click", function () {
    var objetivo = rol() === "paciente" ? "medico" : "paciente", rb = root.querySelector("input[name=orl-dic-rol][value=" + objetivo + "]");
    if (rb) { rb.checked = true; pintaAlt(); }
  });
  Array.prototype.forEach.call(root.querySelectorAll("input[name=orl-dic-rol]"), function (r) { r.addEventListener("change", pintaAlt); });

  /* Plegado: las opciones pasan a la barra del encabezado; desplegado: vuelven a su sitio. Se mueven los mismos elementos, así conservan su estado. */
  var det = document.getElementById("orl-dic-det"), barra = document.getElementById("orl-dic-barra"), ver = document.getElementById("orl-dic-ver");
  var piezas = Array.prototype.map.call(root.querySelectorAll("[data-barra]"), function (el) {
    var sitio = document.createComment("opción"); el.parentNode.insertBefore(sitio, el);
    return { el: el, sitio: sitio, orden: +el.getAttribute("data-barra") };
  }).sort(function (a, b) { return a.orden - b.orden; });
  function acomoda() {
    var abierto = det.open;
    piezas.forEach(function (p) { if (abierto) p.sitio.parentNode.insertBefore(p.el, p.sitio.nextSibling); else barra.appendChild(p.el); });
    barra.hidden = abierto;
  }
  det.addEventListener("toggle", acomoda); acomoda();

  /* Ventana flotante con la transcripción: va directo en <body> para que siga a la vista al cambiar de sección. */
  var vent = document.getElementById("orl-dic-ventana"), cab = document.getElementById("orl-dic-ventana-cab"), fin = document.getElementById("orl-dic-ventana-fin"),
      vacio = document.getElementById("orl-dic-vacio"), ventMsg = document.getElementById("orl-dic-ventana-msg");
  document.body.appendChild(vent);
  function abreVentana() { vent.hidden = false; dentro(); lista.scrollTop = lista.scrollHeight; }
  function cierraVentana() { vent.hidden = true; if (ver.getClientRects().length) ver.focus(); }
  function dentro(x, y) {   // la ventana nunca queda fuera de la pantalla
    if (x === undefined) { if (!vent.style.left) return; x = parseFloat(vent.style.left); y = parseFloat(vent.style.top); }
    vent.style.left = Math.max(0, Math.min(x, window.innerWidth - vent.offsetWidth)) + "px"; vent.style.top = Math.max(0, Math.min(y, window.innerHeight - vent.offsetHeight)) + "px";
    vent.style.right = vent.style.bottom = "auto";
  }
  ver.addEventListener("click", function () { if (vent.hidden) abreVentana(); else cierraVentana(); });
  document.getElementById("orl-dic-ventana-x").addEventListener("click", cierraVentana);
  vent.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.stopPropagation(); cierraVentana(); } });
  window.addEventListener("resize", function () { if (!vent.hidden) dentro(); });
  cab.addEventListener("pointerdown", function (e) {
    if (e.target.closest("button")) return;
    var c = vent.getBoundingClientRect(), dx = e.clientX - c.left, dy = e.clientY - c.top;
    cab.setPointerCapture(e.pointerId); e.preventDefault();
    function mueve(m) { dentro(m.clientX - dx, m.clientY - dy); }
    function suelta() { cab.removeEventListener("pointermove", mueve); cab.removeEventListener("pointerup", suelta); cab.removeEventListener("pointercancel", suelta); }
    cab.addEventListener("pointermove", mueve); cab.addEventListener("pointerup", suelta); cab.addEventListener("pointercancel", suelta);
  });
  fin.addEventListener("click", function () { if (escuchando) detiene(); else inicia(); });

  /* ── Identificación de voces por tono (local) ──────────────────────────────────────────────
     Se mide la frecuencia fundamental de la voz con el micrófono (autocorrelación). Solo se guardan números (Hz) en memoria; el audio no se graba ni se envía.
     Se calibra la voz del médico (y, si se puede, la del paciente) y cada frase se asigna a la voz más cercana. Es aproximado. */
  var autoChk = document.getElementById("orl-dic-auto"), calMed = document.getElementById("orl-dic-cal-med"), calPac = document.getElementById("orl-dic-cal-pac"), calEst = document.getElementById("orl-dic-cal-estado");
  var voz = { ctx: null, an: null, stream: null, buf: null, timer: null, muestras: [], calib: { medico: null, paciente: null }, calibrando: null, desde: 0 };
  function mediana(a) { var b = a.slice().sort(function (x, y) { return x - y; }); return b.length ? b[Math.floor(b.length / 2)] : null; }
  function f0(buf, sr) {
    var n = buf.length, rms = 0, i, lag;
    for (i = 0; i < n; i++) rms += buf[i] * buf[i]; rms = Math.sqrt(rms / n);
    if (rms < 0.012) return 0;
    var minLag = Math.floor(sr / 400), maxLag = Math.min(Math.floor(sr / 70), n >> 1), corr = new Array(maxLag + 2).fill(0), max = 0;
    for (lag = minLag; lag <= maxLag; lag++) {   // autocorrelación normalizada por la energía de ambos tramos
      var c = 0, e1 = 0, e2 = 0, m = n - lag;
      for (i = 0; i < m; i++) { c += buf[i] * buf[i + lag]; e1 += buf[i] * buf[i]; e2 += buf[i + lag] * buf[i + lag]; }
      var v = c / (Math.sqrt(e1 * e2) + 1e-12); corr[lag] = v; if (v > max) max = v;
    }
    if (max < 0.6) return 0;
    for (lag = minLag + 1; lag < maxLag; lag++)   // primer máximo local fuerte (evita elegir el subarmónico, una octava abajo)
      if (corr[lag] >= 0.9 * max && corr[lag] >= corr[lag - 1] && corr[lag] >= corr[lag + 1]) return sr / lag;
    return 0;
  }
  function vozInicia() {
    if (voz.stream || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.resolve(!!voz.stream);
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false } }).then(function (st) {
      var AC = window.AudioContext || window.webkitAudioContext; voz.ctx = new AC(); voz.stream = st;
      voz.an = voz.ctx.createAnalyser(); voz.an.fftSize = 2048; voz.ctx.createMediaStreamSource(st).connect(voz.an); voz.buf = new Float32Array(voz.an.fftSize);
      voz.timer = setInterval(function () {
        voz.an.getFloatTimeDomainData(voz.buf); var f = f0(voz.buf, voz.ctx.sampleRate), t = performance.now();
        if (f) voz.muestras.push({ t: t, f: f });
        while (voz.muestras.length && t - voz.muestras[0].t > 60000) voz.muestras.shift();
        vivo(t);
      }, 60);
      return true;
    }).catch(function () { calEst.textContent = "No se pudo usar el micrófono para medir el tono."; return false; });
  }
  function vozDetiene() {
    if (voz.timer) clearInterval(voz.timer); voz.timer = null;
    if (voz.stream) voz.stream.getTracks().forEach(function (t) { t.stop(); }); voz.stream = null;
    if (voz.ctx) { try { voz.ctx.close(); } catch (x) { /* nada */ } } voz.ctx = null; voz.muestras = [];
  }
  // La voz del médico se guarda en su cuenta (solo un número, el tono medio en Hz): la reconoce desde cualquier equipo. La del paciente se calibra en cada atención.
  var tokenIn = root.closest("form") && root.closest("form").querySelector("input[name=__RequestVerificationToken]"), urlTono = new URL("dictado/voz-medico", document.baseURI).href;
  function guardaTono(hz) {
    if (!tokenIn) return;
    fetch(urlTono + (hz ? "?hz=" + hz.toFixed(1) : ""), { method: "POST", credentials: "same-origin", headers: { "RequestVerificationToken": tokenIn.value } })
      .then(function (r) { if (!r.ok) calEst.textContent += " (no se pudo guardar en su cuenta)"; }).catch(function () { calEst.textContent += " (no se pudo guardar en su cuenta)"; });
  }
  var gm = parseFloat(root.getAttribute("data-tono-medico")); if (gm > 60 && gm < 450) voz.calib.medico = gm;
  function resumenCalib() {
    var partes = []; if (voz.calib.medico) partes.push("médico ≈ " + Math.round(voz.calib.medico) + " Hz (guardada en su cuenta)"); if (voz.calib.paciente) partes.push("paciente ≈ " + Math.round(voz.calib.paciente) + " Hz");
    return partes.length ? "Voces calibradas: " + partes.join(" · ") + "." : "";
  }
  if (calEst && voz.calib.medico) calEst.textContent = resumenCalib() + " Calibre al paciente para mayor precisión.";
  function calibrado() { return !!(voz.calib.medico || voz.calib.paciente); }
  function clasifica(f) {
    var m = voz.calib.medico, p = voz.calib.paciente; if (!f) return null;
    if (m && p) return Math.abs(Math.log(f / m)) <= Math.abs(Math.log(f / p)) ? "medico" : "paciente";
    if (m) return Math.abs(Math.log(f / m)) < 0.15 ? "medico" : "paciente";
    if (p) return Math.abs(Math.log(f / p)) < 0.15 ? "paciente" : "medico";
    return null;
  }
  function ponRol(r) { var rb = root.querySelector("input[name=orl-dic-rol][value=" + r + "]"); if (rb && !rb.checked) { rb.checked = true; pintaAlt(); } }
  function vivo(t) {   // indicador en vivo: la voz de los últimos 1,2 s mueve el selector
    if (voz.calibrando) { if (t - voz.desde > 4000) terminaCalibracion(); return; }
    if (!autoChk || !autoChk.checked || !calibrado()) return;
    var f = mediana(voz.muestras.filter(function (x) { return t - x.t < 1200; }).map(function (x) { return x.f; })), n = voz.muestras.filter(function (x) { return t - x.t < 1200; }).length;
    if (n >= 5) { var r = clasifica(f); if (r) ponRol(r); }
  }
  var ultimoFin = 0;
  function rolDeFrase() {   // voz de la frase recién terminada (desde la anterior hasta ahora)
    var t = performance.now(), ini = Math.max(ultimoFin, t - 15000);
    var fs = voz.muestras.filter(function (x) { return x.t > ini; }).map(function (x) { return x.f; }); ultimoFin = t;
    if (autoChk && autoChk.checked && calibrado() && fs.length >= 5) return clasifica(mediana(fs));
    return null;
  }
  function calibra(quien) {
    calEst.classList.add("orl-dic-activo");   // en la barra plegada el estado de calibración solo se muestra cuando se usa
    vozInicia().then(function (okMic) {
      if (!okMic) return; voz.calibrando = quien; voz.desde = performance.now(); voz.muestras = [];
      calEst.textContent = "Calibrando la voz del " + (quien === "medico" ? "médico" : "paciente") + ": hable durante 4 segundos…";
    });
  }
  function terminaCalibracion() {
    var q = voz.calibrando; voz.calibrando = null;
    var fs = voz.muestras.map(function (x) { return x.f; });
    if (fs.length < 15) { calEst.textContent = "No se oyó suficiente voz: acérquese al micrófono y repita."; }
    else { voz.calib[q] = mediana(fs); if (q === "medico") guardaTono(voz.calib.medico); }
    if (voz.calib.medico || voz.calib.paciente) calEst.textContent = resumenCalib();
    if (!escuchando && !voz.calibrando) vozDetiene();
  }
  var olvida = document.getElementById("orl-dic-olvidar");
  if (olvida) olvida.addEventListener("click", function () { voz.calib.medico = null; guardaTono(null); calEst.textContent = "Se borró la calibración del médico de su cuenta."; });
  if (calMed) calMed.addEventListener("click", function () { calibra("medico"); });
  if (calPac) calPac.addEventListener("click", function () { calibra("paciente"); });
  function rol() { var r = root.querySelector("input[name=orl-dic-rol]:checked"); return r ? r.value : "paciente"; }
  // Cada renglón conserva su elemento: así se puede corregir una frase mientras siguen llegando otras.
  function renglon(l) {
    var f = document.createElement("div"), b = document.createElement("button"), t = document.createElement("span");
    b.type = "button"; b.title = "Cambiar quién habló"; b.className = "orl-dic-etq";
    function rotula() { f.className = "orl-dic-linea orl-dic-" + l.rol; b.textContent = etiqueta[l.rol]; }
    b.addEventListener("click", function () { l.rol = l.rol === "paciente" ? "medico" : "paciente"; rotula(); refresca(); });
    t.className = "orl-dic-txt"; t.contentEditable = "true"; t.textContent = l.texto;
    t.addEventListener("input", function () { l.texto = t.textContent; refresca(); });
    rotula(); f.appendChild(b); f.appendChild(t); return f;
  }
  var parcialEl = document.createElement("div"); parcialEl.className = "orl-dic-linea orl-dic-interino";
  function pinta() {
    if (!lineas.length) lista.textContent = "";
    if (parcialEl.parentNode) parcialEl.remove();
    lineas.forEach(function (l) { if (!l.el) { l.el = renglon(l); lista.appendChild(l.el); } });
    if (interino) { parcialEl.textContent = interino; lista.appendChild(parcialEl); }
    vacio.hidden = !!(lineas.length || interino);
    if (!lista.contains(document.activeElement)) lista.scrollTop = lista.scrollHeight;
    refresca();
  }
  function refresca() {
    ver.hidden = !lineas.length && !escuchando; ver.textContent = "Ver transcripción (" + lineas.length + ")";
    bPac.disabled = !enf || enf.readOnly || !pendientes().length;
  }
  // «Enfermedad actual» lleva solo lo que refiere el paciente: lo dicho por el médico queda en la ventana y nunca se copia. Cada frase se agrega una sola vez.
  function pendientes() { return lineas.filter(function (l) { return l.rol === "paciente" && !l.agregada && l.texto.trim(); }); }
  function agrega() {
    var nuevas = pendientes(); if (!nuevas.length) return;
    enf.value = (enf.value.trim() ? enf.value.replace(/\s+$/, "") + "\n" : "") + nuevas.map(function (l) { l.agregada = true; return l.texto.trim(); }).join("\n");
    enf.dispatchEvent(new Event("input", { bubbles: true })); msg("Agregado a «Enfermedad actual»; puede editarlo."); refresca();
  }
  function inicia() {
    rec = new SR(); rec.lang = "es-CO"; rec.continuous = true; rec.interimResults = true;
    rec.onresult = function (e) {
      var parcial = "";
      for (var i = e.resultIndex; i < e.results.length; i++) {
        var r = e.results[i], t = r[0].transcript.trim();
        if (r.isFinal) { if (t) lineas.push({ rol: rolDeFrase() || rol(), texto: t.charAt(0).toUpperCase() + t.slice(1) }); } else parcial += " " + t;
      }
      interino = parcial.trim() ? parcial.trim() + "…" : null; pinta();
    };
    rec.onerror = function (e) {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") { msg("No hay permiso de micrófono: permítalo en el navegador."); escuchando = false; botones(); }
      else if (e.error === "no-speech" || e.error === "aborted") { /* silencio: se reinicia en onend */ }
      else msg("Error del reconocimiento de voz: " + e.error);
    };
    rec.onend = function () { interino = null; if (escuchando) { try { rec.start(); } catch (x) { /* ya iniciado */ } } else { pinta(); botones(); } };
    if (autoChk && autoChk.checked) vozInicia();
    ultimoFin = performance.now();
    try { rec.start(); escuchando = true; abreVentana(); msg("Escuchando… hable cerca del micrófono."); } catch (x) { msg("No se pudo iniciar el micrófono."); }
    botones();
  }
  function detiene() { escuchando = false; if (rec) rec.stop(); if (!voz.calibrando) vozDetiene(); msg("Escucha detenida."); botones(); }
  function botones() { ini.textContent = escuchando ? "Detener escucha" : "Iniciar escucha"; ini.classList.toggle("btn-danger", escuchando); ini.classList.toggle("btn-primary", !escuchando); ok.disabled = escuchando;
    fin.textContent = ini.textContent; fin.className = ini.className; vent.classList.toggle("orl-dic-oyendo", escuchando); refresca(); }
  if (!SR) { ok.disabled = true; ini.disabled = true; msg("Este navegador no permite la transcripción por voz. Use Chrome o Edge."); return; }
  ok.addEventListener("change", function () { ini.disabled = !ok.checked; });
  ini.addEventListener("click", function () { if (escuchando) detiene(); else inicia(); });
  bPac.addEventListener("click", agrega);
  limpiar.addEventListener("click", function () { lineas = []; interino = null; pinta(); msg(""); });
  window.addEventListener("pagehide", function () { escuchando = false; vozDetiene(); if (rec) { try { rec.abort(); } catch (x) { /* nada */ } } });
})();
