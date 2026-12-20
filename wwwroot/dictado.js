/* Escuchar la consulta (transcripción por voz) con el reconocimiento de voz del navegador (Web Speech API).
   - No se guarda audio; el texto vive solo en pantalla hasta que el médico lo agrega al relato de enfermedad actual.
   - Cada frase queda marcada como «Paciente» o «Médico» según el rol elegido; se puede corregir tocando la etiqueta o editando el texto. */
(function () {
  "use strict";
  var root = document.getElementById("orl-dic"); if (!root) return;
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var ok = document.getElementById("orl-dic-ok"), ini = document.getElementById("orl-dic-ini"), estado = document.getElementById("orl-dic-estado"),
      lista = document.getElementById("orl-dic-lista"), bTodo = document.getElementById("orl-dic-agregar"), bPac = document.getElementById("orl-dic-agregar-pac"),
      limpiar = document.getElementById("orl-dic-limpiar"), enf = document.getElementById("Enfermedad");
  var nombres = { paciente: root.getAttribute("data-paciente") || "", medico: root.getAttribute("data-medico") || "" };
  var etiqueta = { paciente: "Paciente", medico: "Médico" };
  var lineas = [], rec = null, escuchando = false, interino = null;
  function msg(t) { estado.textContent = t || ""; }
  var alt = document.getElementById("orl-dic-alt");
  function pintaAlt() {
    if (!alt) return; var r = rol();
    alt.className = "orl-dic-alt orl-dic-alt-" + r;
    alt.querySelector(".orl-dic-alt-txt").textContent = r === "paciente" ? "Habla el paciente · toque para pasar al médico" : "Habla el médico · toque para pasar al paciente";
  }
  if (alt) alt.addEventListener("click", function () {
    var objetivo = rol() === "paciente" ? "medico" : "paciente", rb = root.querySelector("input[name=orl-dic-rol][value=" + objetivo + "]");
    if (rb) { rb.checked = true; pintaAlt(); }
  });
  Array.prototype.forEach.call(root.querySelectorAll("input[name=orl-dic-rol]"), function (r) { r.addEventListener("change", pintaAlt); });
  function rol() { var r = root.querySelector("input[name=orl-dic-rol]:checked"); return r ? r.value : "paciente"; }
  function hayTexto() { return lineas.some(function (l) { return l.texto.trim(); }); }
  function pinta() {
    lista.textContent = "";
    lineas.forEach(function (l, i) {
      var f = document.createElement("div"); f.className = "orl-dic-linea orl-dic-" + l.rol;
      var b = document.createElement("button"); b.type = "button"; b.className = "orl-dic-etq"; b.textContent = etiqueta[l.rol]; b.title = "Cambiar quién habló";
      b.addEventListener("click", function () { l.rol = l.rol === "paciente" ? "medico" : "paciente"; pinta(); });
      var t = document.createElement("span"); t.className = "orl-dic-txt"; t.contentEditable = "true"; t.textContent = l.texto;
      t.addEventListener("input", function () { l.texto = t.textContent; refresca(); });
      f.appendChild(b); f.appendChild(t); lista.appendChild(f);
    });
    if (interino) { var p = document.createElement("div"); p.className = "orl-dic-linea orl-dic-interino"; p.textContent = interino; lista.appendChild(p); }
    lista.scrollTop = lista.scrollHeight; refresca();
  }
  function refresca() { var h = hayTexto() && !!enf && !enf.readOnly; bTodo.disabled = !h; bPac.disabled = !(h && lineas.some(function (l) { return l.rol === "paciente" && l.texto.trim(); })); }
  function agrega(soloPaciente) {
    var txt = lineas.filter(function (l) { return l.texto.trim() && (!soloPaciente || l.rol === "paciente"); })
      .map(function (l) { return soloPaciente ? l.texto.trim() : etiqueta[l.rol] + ": " + l.texto.trim(); }).join("\n");
    if (!txt) return;
    enf.value = (enf.value.trim() ? enf.value.replace(/\s+$/, "") + "\n" : "") + txt;
    enf.dispatchEvent(new Event("input", { bubbles: true })); msg("Agregado al relato; puede editarlo.");
  }
  function inicia() {
    rec = new SR(); rec.lang = "es-CO"; rec.continuous = true; rec.interimResults = true;
    rec.onresult = function (e) {
      var parcial = "";
      for (var i = e.resultIndex; i < e.results.length; i++) {
        var r = e.results[i], t = r[0].transcript.trim();
        if (r.isFinal) { if (t) lineas.push({ rol: rol(), texto: t.charAt(0).toUpperCase() + t.slice(1) }); } else parcial += " " + t;
      }
      interino = parcial.trim() ? parcial.trim() + "…" : null; pinta();
    };
    rec.onerror = function (e) {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") { msg("No hay permiso de micrófono: permítalo en el navegador."); escuchando = false; botones(); }
      else if (e.error === "no-speech" || e.error === "aborted") { /* silencio: se reinicia en onend */ }
      else msg("Error del reconocimiento de voz: " + e.error);
    };
    rec.onend = function () { interino = null; if (escuchando) { try { rec.start(); } catch (x) { /* ya iniciado */ } } else { pinta(); botones(); } };
    try { rec.start(); escuchando = true; msg("Escuchando… hable cerca del micrófono."); } catch (x) { msg("No se pudo iniciar el micrófono."); }
    botones();
  }
  function detiene() { escuchando = false; if (rec) rec.stop(); msg("Escucha detenida."); botones(); }
  function botones() { ini.textContent = escuchando ? "Detener escucha" : "Iniciar escucha"; ini.classList.toggle("btn-danger", escuchando); ini.classList.toggle("btn-primary", !escuchando); ok.disabled = escuchando; }
  if (!SR) { ok.disabled = true; ini.disabled = true; msg("Este navegador no permite la transcripción por voz. Use Chrome o Edge."); return; }
  ok.addEventListener("change", function () { ini.disabled = !ok.checked; });
  ini.addEventListener("click", function () { if (escuchando) detiene(); else inicia(); });
  bTodo.addEventListener("click", function () { agrega(false); });
  bPac.addEventListener("click", function () { agrega(true); });
  limpiar.addEventListener("click", function () { lineas = []; interino = null; pinta(); msg(""); });
  window.addEventListener("pagehide", function () { escuchando = false; if (rec) { try { rec.abort(); } catch (x) { /* nada */ } } });
})();
