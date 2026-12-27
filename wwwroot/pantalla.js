// Pantalla de llamado para TV: nombra al paciente cuando se le llama. Consulta la lista cada pocos segundos y de inmediato cuando el canal de la sala avisa un cambio.
(function () {
  var tv = document.getElementById('tv'); if (!tv) return;
  var nombreEl = document.getElementById('tv-nombre'), turnoEl = document.getElementById('tv-turno'), consEl = document.getElementById('tv-consultorio'), previosEl = document.getElementById('tv-previos'), rotuloEl = document.getElementById('tv-rotulo');
  var btn = document.getElementById('tv-activar'), llamadasEl = document.getElementById('tv-llamadas'), estado = document.getElementById('tv-estado'), reloj = document.getElementById('tv-reloj');
  var url = tv.dataset.datos, vistos = null, sonido = false, ctx = null, cola = [], hablando = false;

  function tictac() { var d = new Date(); reloj.textContent = d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Bogota' }) + ' · ' + d.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Bogota' }); }
  tictac(); setInterval(tictac, 15000);

  function esc(t) { var d = document.createElement('div'); d.textContent = t; return d.innerHTML; }
  function pitar() {
    try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume();
      [[880, 0], [660, 0.22]].forEach(function (n) { var o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = n[0]; o.connect(g); g.connect(ctx.destination);
        var t0 = ctx.currentTime + n[1]; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.35, t0 + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.4); o.start(t0); o.stop(t0 + 0.45); });
    } catch (e) { /* sin audio: la pantalla igual muestra el llamado */ }
  }
  function voz() {
    var vs = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
    return vs.find(function (v) { return /^es-(CO|MX|US|419)/i.test(v.lang); }) || vs.find(function (v) { return /^es/i.test(v.lang); }) || null;
  }
  function decir(texto, fin) {
    if (!window.speechSynthesis) { fin(); return; }
    var u = new SpeechSynthesisUtterance(texto); u.lang = 'es-CO'; var v = voz(); if (v) u.voice = v; u.rate = 0.88; u.pitch = 1; u.volume = 1;
    u.onend = fin; u.onerror = fin; speechSynthesis.speak(u);
  }
  function anunciar(c) {
    return new Promise(function (ok) {
      if (!sonido) { ok(); return; }
      pitar();
      setTimeout(function () {
        var frase = c.nombre + ' pasar ' + (c.consultorio ? 'al consultorio ' + c.consultorio : 'a consulta') + '.';
        decir(frase, function () { setTimeout(function () { decir(frase, ok); }, 1800); });
      }, 900);
    });
  }
  // Muestra al paciente actual; cuando ya inició su atención (estado EnAtencion) la pantalla avisa que ya está en consultorio.
  function mostrar(c) {
    var enc = c.estado === 'EnAtencion';
    nombreEl.textContent = c.nombre; turnoEl.textContent = 'Turno ' + c.turno + (enc ? ' · en atención' : '');
    if (rotuloEl) rotuloEl.textContent = enc ? 'Ya está en consultorio' : 'Llamando a';
    if (consEl) { consEl.textContent = c.consultorio ? 'Consultorio: ' + c.consultorio : ''; consEl.hidden = !c.consultorio; }
    if (llamadasEl) { llamadasEl.textContent = 'Llamado ' + (c.llamadas || 1); llamadasEl.hidden = enc || !(c.llamadas > 0); }
  }
  function siguiente() {
    if (hablando || cola.length === 0) return; hablando = true;
    var c = cola.shift();
    mostrar(c); if (consEl) { consEl.textContent = c.consultorio ? 'Consultorio: ' + c.consultorio : ''; consEl.hidden = !c.consultorio; }
    tv.classList.remove('orl-tv-nuevo'); void tv.offsetWidth; tv.classList.add('orl-tv-nuevo');
    anunciar(c).then(function () { hablando = false; siguiente(); });
  }
  function pintar(lista) {
    previosEl.innerHTML = lista.slice(1, 5).map(function (c) { return '<li><span class="orl-tv-p-nom">' + esc(c.nombre) + '</span><span class="orl-tv-p-turno">' + esc((c.consultorio ? 'Consultorio: ' + c.consultorio : c.turno) + (c.estado === 'EnAtencion' ? ' · en consultorio' : '')) + '</span></li>'; }).join('');
  }
  async function refrescar() {
    try {
      var r = await fetch(url, { credentials: 'same-origin', headers: { 'Accept': 'application/json' } });
      if (r.status === 401 || r.status === 403) { estado.textContent = 'La sesión terminó: vuelva a iniciar sesión en esta pantalla.'; return; }
      if (!r.ok) return;
      var lista = (await r.json()).llamados || [];
      if (vistos === null) { vistos = {}; lista.forEach(function (c) { vistos[c.clave] = 1; }); pintar(lista); return; }   // lo ya llamado antes de abrir la pantalla no se vuelve a anunciar
      var nuevos = lista.filter(function (c) { return !vistos[c.clave]; }).reverse();
      nuevos.forEach(function (c) { vistos[c.clave] = 1; cola.push(c); });
      if (nuevos.length) { pintar(lista); siguiente(); }
      else if (lista.length > 0 && !hablando && cola.length === 0) { mostrar(lista[0]); pintar(lista); }   // sin llamados nuevos: refleja el cambio de estado (p. ej. ya inició la atención)
      else if (lista.length === 0) { nombreEl.textContent = '—'; turnoEl.textContent = 'Espere su llamado, por favor'; if (consEl) consEl.hidden = true; if (llamadasEl) llamadasEl.hidden = true; }
    } catch (e) { /* se reintenta en el próximo ciclo */ }
  }
  // Sonido y pantalla completa: el navegador solo los permite tras un gesto de la persona. Se intenta de inmediato (sirve si ya hubo un gesto en esta pestaña);
  // si no, un aviso a toda la pantalla pide tocarla o pulsar cualquier tecla UNA vez, y desaparece.
  function activar() {
    if (sonido) return; sonido = true; pitar();
    try { if (window.speechSynthesis) { speechSynthesis.getVoices(); var u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch (e) { }
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(function () { });
    btn.hidden = true; tv.classList.add('orl-tv-sonando');
  }
  ['click', 'touchend', 'keydown'].forEach(function (ev) { document.addEventListener(ev, activar, { once: false, passive: true }); });
  if (navigator.userActivation && navigator.userActivation.hasBeenActive) activar(); else btn.hidden = false;
  if (window.speechSynthesis) speechSynthesis.onvoiceschanged = function () { /* carga de voces */ };
  refrescar(); setInterval(refrescar, 4000);
  if (window.signalR) {
    var base = document.baseURI.replace(/[^/]*$/, '');
    var conn = new signalR.HubConnectionBuilder().withUrl(base + 'hubs/sala').withAutomaticReconnect().build();
    conn.on('cambio', refrescar);
    conn.onreconnected(function () { conn.invoke('UnirseASede', parseInt(tv.dataset.sede, 10)); refrescar(); });
    conn.start().then(function () { return conn.invoke('UnirseASede', parseInt(tv.dataset.sede, 10)); }).catch(function () { /* queda la consulta periódica */ });
  }
})();
