// Sala de espera en tiempo real: el servidor solo avisa «cambio»; la página vuelve a pedir la lista (con la sesión y permisos del usuario).
(function () {
  var sala = document.getElementById('sala');
  if (!sala || !window.signalR) return;
  var estado = document.getElementById('sala-estado');
  var base = document.baseURI.replace(/[^/]*$/, '');
  var conn = new signalR.HubConnectionBuilder().withUrl(base + 'hubs/sala').withAutomaticReconnect().build();
  async function refrescar() {
    try {
      var r = await fetch(location.href, { credentials: 'same-origin', headers: { 'Accept': 'text/html' } });
      if (!r.ok) return;
      var doc = new DOMParser().parseFromString(await r.text(), 'text/html');
      var nuevo = doc.getElementById('sala-lista');
      if (nuevo) document.getElementById('sala-lista').innerHTML = nuevo.innerHTML;
    } catch (e) { /* se reintenta con el próximo aviso */ }
  }
  conn.on('cambio', refrescar);
  conn.onreconnected(function () { conn.invoke('UnirseASede', parseInt(sala.dataset.sede, 10)); refrescar(); if (estado) estado.textContent = 'La lista se actualiza sola cuando hay cambios.'; });
  conn.onreconnecting(function () { if (estado) estado.textContent = 'Reconectando… actualice la página si no se refresca.'; });
  conn.start().then(function () { return conn.invoke('UnirseASede', parseInt(sala.dataset.sede, 10)); })
    .catch(function () { if (estado) estado.textContent = 'Sin actualización automática: recargue la página para ver cambios.'; });
})();
