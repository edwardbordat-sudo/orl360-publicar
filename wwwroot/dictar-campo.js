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
  /* Escribe en el campo mientras se habla: el tramo provisional se reemplaza a medida que el navegador lo corrige y queda fijo al terminar la frase.
     Si entretanto la persona escribe en otra parte del campo, su texto y su cursor se respetan. */
  function escritor(campo) {
    var vivo = "", pos = 0;   // tramo provisional y dónde empieza
    return function (texto, fijo) {
      var v = campo.value, a = campo.selectionStart, z = campo.selectionEnd, foco = document.activeElement === campo;
      if (vivo && v.substr(pos, vivo.length) !== vivo) { pos = v.lastIndexOf(vivo); if (pos < 0) vivo = ""; }
      if (!vivo) pos = v.length;
      var antes = v.slice(0, pos), despues = v.slice(pos + vivo.length);
      var nuevo = texto ? (antes && !/\s$/.test(antes) ? " " : "") + texto : "";
      if (campo.maxLength > 0) nuevo = nuevo.slice(0, Math.max(0, campo.maxLength - antes.length - despues.length));
      if (nuevo !== vivo) {
        var finViejo = pos + vivo.length, mueve = function (p) { return p <= pos && vivo ? p : p >= finViejo ? p + nuevo.length - vivo.length : pos + nuevo.length; };
        campo.value = antes + nuevo + despues;
        if (foco) campo.setSelectionRange(mueve(a), mueve(z));
        campo.dispatchEvent(new Event("input", { bubbles: true }));   // el autoguardado y el alto automático lo detectan como texto escrito
        if (!foco || a >= v.length) campo.scrollTop = campo.scrollHeight;
      }
      vivo = fijo ? "" : nuevo;
    };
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
      var rec = new SR(); rec.lang = "es-CO"; rec.continuous = true; rec.interimResults = true;
      var escribe = escritor(campo), fijas = 0;
      rec.onresult = function (e) {
        var parcial = [];
        for (var i = fijas; i < e.results.length; i++) {
          var t = e.results[i][0].transcript.trim();
          if (e.results[i].isFinal && i === fijas) { escribe(t, true); fijas++; } else if (t) parcial.push(t);
        }
        escribe(parcial.join(" "), false);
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
