// «Organizar con IA» en Enfermedad actual. El médico decide cuándo; se envía solo el texto seleccionado (o todo el campo).
// La propuesta se ve al lado del original, es editable y solo se incorpora si el médico lo pide. El texto anterior se conserva para deshacer.
// El guardado lo hace el autoguardado existente (se dispara con el evento input). Si algo falla, el texto del médico no cambia.
(function () {
  var raiz = document.getElementById('orl-ia');
  if (!raiz || raiz.dataset.orlInit) return; raiz.dataset.orlInit = '1';
  var form = document.getElementById('atencion-form'), ta = document.getElementById('Enfermedad');
  if (!form || !ta) return;
  var $ = function (id) { return document.getElementById(id); };
  var token = form.querySelector('input[name="__RequestVerificationToken"]').value;
  var base = form.dataset.autoguardar.replace(/\/autoguardar$/, '');
  var urlOrg = raiz.dataset.url, urlDec = urlOrg + '/decision';
  var btn = $('orl-ia-organizar'), panel = $('orl-ia-panel'), est = $('orl-ia-estado'), cols = $('orl-ia-cols'), orig = $('orl-ia-orig'), prop = $('orl-ia-prop'),
      prov = $('orl-ia-prov'), adv = $('orl-ia-adv'), inc = $('orl-ia-incorporar'), desc = $('orl-ia-descartar'), ret = $('orl-ia-reintentar'), und = $('orl-ia-deshacer'),
      guardado = $('borrador-estado');
  var ctx = null, anterior = null, obs = null;

  function post(url, cuerpo) {
    return fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'RequestVerificationToken': token }, body: JSON.stringify(cuerpo) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, j: j }; }); });
  }
  function ocultarBotones() { [inc, desc, ret, und].forEach(function (b) { b.hidden = true; }); }
  function mensaje(t, error) { est.textContent = t; est.classList.toggle('orl-ia-error', !!error); }
  function cerrar() { panel.hidden = true; cols.hidden = true; adv.hidden = true; ocultarBotones(); mensaje(''); ctx = null; if (obs) { obs.disconnect(); obs = null; } }
  function decidir(d) { post(urlDec, { decision: d }).catch(function () { }); }   // registro del criterio del médico; no bloquea el trabajo

  function pedir() {
    var s = ta.selectionStart, e = ta.selectionEnd, sel = e > s && ta.value.substring(s, e).trim().length > 0;
    var texto = sel ? ta.value.substring(s, e) : ta.value;
    if (!texto.trim()) { panel.hidden = false; ocultarBotones(); cols.hidden = true; mensaje('Escriba o seleccione el texto que desea organizar.', true); return; }
    ctx = { enviado: texto, sel: sel, ini: sel ? s : 0, completo: ta.value };
    panel.hidden = false; cols.hidden = true; adv.hidden = true; ocultarBotones(); und.hidden = true; btn.disabled = true;
    mensaje('Organizando… (su texto no se modifica mientras tanto)');
    post(urlOrg, { texto: texto }).then(function (r) {
      btn.disabled = false;
      if (!r.ok || !r.j.propuesta) { ocultarBotones(); ret.hidden = false; mensaje((r.j && r.j.error) || (r.status === 403 ? 'No tiene permiso para usar la IA.' : 'No se pudo organizar. Su texto no cambió; puede reintentar o seguir escribiendo.'), true); return; }
      orig.value = texto; prop.value = r.j.propuesta;
      prov.textContent = r.j.simulado ? 'Proveedor simulado: solo ordena el formato' : 'Proveedor: ' + r.j.proveedor;
      adv.innerHTML = ''; (r.j.advertencias || []).forEach(function (a) { var li = document.createElement('li'); li.textContent = a; adv.appendChild(li); }); adv.hidden = !(r.j.advertencias || []).length;
      cols.hidden = false; inc.hidden = false; desc.hidden = false; ret.hidden = true;
      mensaje('Propuesta lista. Revise y edite si lo necesita; no se ha cambiado su nota.');
    }).catch(function () { btn.disabled = false; ocultarBotones(); ret.hidden = false; mensaje('No hay conexión con el servidor. Su texto no cambió; puede reintentar o seguir escribiendo.', true); });
  }

  function seguirGuardado() {
    if (!guardado) return;
    if (obs) obs.disconnect();
    function pintar() { mensaje('Incorporado a la nota. ' + guardado.textContent.trim(), guardado.classList.contains('orl-guardado-error')); }
    obs = new MutationObserver(pintar); obs.observe(guardado, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    window.setTimeout(pintar, 50);
  }

  function incorporar() {
    var nuevo = prop.value.trim();
    if (!nuevo) { mensaje('La propuesta está vacía; escriba algo o descártela.', true); return; }
    var actual = ta.value, ini = ctx.ini, fin = ctx.ini + ctx.enviado.length;
    if (actual.substring(ini, fin) !== ctx.enviado) {      // el médico siguió escribiendo: se ubica el fragmento enviado
      ini = actual.indexOf(ctx.enviado);
      if (ini < 0) { mensaje('El texto cambió mientras tanto y ya no coincide con el que se organizó. No se incorporó nada; vuelva a organizar.', true); return; }
      fin = ini + ctx.enviado.length;
    }
    anterior = actual;                                       // el texto original se conserva para deshacer
    ta.value = actual.substring(0, ini) + nuevo + actual.substring(fin);
    ta.dispatchEvent(new Event('input', { bubbles: true })); ta.dispatchEvent(new Event('change', { bubbles: true }));   // dispara el autoguardado existente
    decidir('incorporada');
    cols.hidden = true; adv.hidden = true; ocultarBotones(); und.hidden = false; ctx = null;
    seguirGuardado();
  }
  function deshacer() {
    if (anterior === null) return;
    ta.value = anterior; anterior = null;
    ta.dispatchEvent(new Event('input', { bubbles: true })); ta.dispatchEvent(new Event('change', { bubbles: true }));
    decidir('deshecha'); ocultarBotones(); mensaje('Se restauró el texto anterior.');
    if (obs) { obs.disconnect(); obs = null; }
  }
  function descartar() { decidir('descartada'); cerrar(); }

  btn.addEventListener('click', pedir);
  ret.addEventListener('click', pedir);
  inc.addEventListener('click', incorporar);
  desc.addEventListener('click', descartar);
  und.addEventListener('click', deshacer);
}());
