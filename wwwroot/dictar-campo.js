/* Dictado por micrófono en los campos de texto clínico (Motivo, Enfermedad, Análisis, Plan…).
   Usa el reconocimiento de voz del navegador (Web Speech API); no se guarda audio en la aplicación: el texto dictado queda en el campo y se autoguarda como cualquier texto escrito.
   Nota: según el navegador, el reconocimiento puede procesarse en un servicio externo del fabricante. [VERIFICAR con jurídico/calidad] antes de usarlo con datos reales de pacientes. */
(function () {
  "use strict";
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var campos = document.querySelectorAll("textarea[data-texto-clinico]:not([readonly])");
  if (!campos.length) return;
  var activo = null;   // { campo, rec, boton }

  function detener() { if (activo) { try { activo.rec.stop(); } catch (e) { } } }
  function insertar(campo, texto) {
    var base = campo.value, sep = base && !/\s$/.test(base) ? " " : "";
    campo.value = base + sep + texto;
    campo.dispatchEvent(new Event("input", { bubbles: true }));   // el autoguardado y el alto automático lo detectan como texto escrito
  }
  function preparar(campo) {
    var barra = document.createElement("div"); barra.className = "orl-dictar d-flex align-items-center gap-2 mt-1";
    var b = document.createElement("button"); b.type = "button"; b.className = "btn btn-sm btn-outline-primary"; b.setAttribute("aria-pressed", "false");
    var est = document.createElement("span"); est.className = "small text-muted"; est.setAttribute("aria-live", "polite");
    b.textContent = "🎤 Dictar por micrófono";
    if (!SR) { b.disabled = true; est.textContent = "Su navegador no permite dictar por voz (use Chrome o Edge)."; }
    barra.appendChild(b); barra.appendChild(est); campo.insertAdjacentElement("afterend", barra);
    b.addEventListener("click", function () {
      if (activo && activo.campo === campo) { detener(); return; }
      detener();
      var rec = new SR(); rec.lang = "es-CO"; rec.continuous = true; rec.interimResults = false;
      rec.onresult = function (e) {
        for (var i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) insertar(campo, e.results[i][0].transcript.trim());
      };
      rec.onerror = function (e) { est.textContent = e.error === "not-allowed" ? "Permita el uso del micrófono en el navegador." : "No se pudo escuchar (" + e.error + ")."; };
      rec.onend = function () { b.textContent = "🎤 Dictar por micrófono"; b.setAttribute("aria-pressed", "false"); b.classList.remove("btn-danger"); b.classList.add("btn-outline-primary"); if (activo && activo.rec === rec) activo = null; if (!/Permita|No se pudo/.test(est.textContent)) est.textContent = ""; };
      activo = { campo: campo, rec: rec };
      est.textContent = "Escuchando… hable y pulse de nuevo para detener.";
      b.textContent = "⏹ Detener dictado"; b.setAttribute("aria-pressed", "true"); b.classList.remove("btn-outline-primary"); b.classList.add("btn-danger");
      try { rec.start(); } catch (e) { est.textContent = "No se pudo iniciar el micrófono."; }
    });
  }
  Array.prototype.forEach.call(campos, preparar);
  window.addEventListener("pagehide", detener);
})();
