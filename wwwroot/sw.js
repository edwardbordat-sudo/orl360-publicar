/* ZENTRA 360 Clinic · service worker (aplicación instalable).
   Guarda SOLO archivos estáticos (estilos, scripts, imágenes de la interfaz) para abrir más rápido.
   Nunca guarda páginas, datos clínicos, historias, formularios ni respuestas de la API: todo eso se pide siempre al servidor.
   Sin conexión, o mientras la aplicación se actualiza, muestra una pantalla de aviso en vez del error del navegador. */
const VERSION = 'orl360-v1';
const ESTATICOS = VERSION + '-estaticos';
const ES_ESTATICO = /(?:^|\/)(?:lib|img|_framework)\/|\.(?:css|js|woff2?|ico)$|\/favicon\.png$/i;
const NO_CACHEAR = /\/(?:marca|adjunto|atencion|paciente|factura|recibo|consentimiento|admin)\b/i;

const OFFLINE = '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<title>Un momento · ZENTRA 360 Clinic</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,Segoe UI,sans-serif;background:#F1F4F9;color:#0B2238;text-align:center;padding:1.5rem}' +
  '.t{max-width:26rem}.i{width:5rem;height:5rem;border-radius:1.2rem;margin:0 auto 1.2rem;background:linear-gradient(135deg,#0B2238,#0F6D72);color:#fff;display:grid;place-items:center;font-weight:800;font-size:1.3rem}' +
  'h1{font-size:1.4rem;margin:.2rem 0}p{color:#41566b}button{margin-top:1rem;border:0;border-radius:.7rem;padding:.8rem 1.6rem;font-size:1rem;font-weight:700;color:#fff;background:#0F6D72;cursor:pointer}</style></head>' +
  '<body><div class="t"><div class="i">ORL</div><h1 id="t">La aplicación se está actualizando o reiniciando</h1><p id="p">Espere un momento: esta página se abrirá sola cuando esté lista.</p>' +
  '<button onclick="location.reload()">Reintentar</button></div><script>' +
  'function ver(){if(navigator.onLine===false){t.textContent="Sin conexión";p.textContent="ZENTRA 360 Clinic necesita internet para mostrar y guardar la información de los pacientes. Revise su conexión: la página se abrirá sola cuando vuelva.";}}' +
  'var t=document.getElementById("t"),p=document.getElementById("p");ver();' +
  'setInterval(function(){ver();fetch("SALUD",{cache:"no-store"}).then(function(r){if(r.ok)location.reload();}).catch(function(){});},5000);</script></body></html>';
function espera() { return new Response(OFFLINE.replace('SALUD', new URL('health', self.registration.scope).pathname), { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }); }
// 502/503/504 sin la marca de la aplicación: responde el servidor web mientras se instala la versión nueva.
function revisar(resp) { return resp.status >= 502 && resp.status <= 504 && !resp.headers.has('X-Orl360') ? espera() : resp; }

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf('orl360-') === 0 && k !== ESTATICOS; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET') return;
  var u = new URL(r.url);
  if (u.origin !== self.location.origin) return;
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(revisar, espera));
    return;
  }
  if (!ES_ESTATICO.test(u.pathname) || NO_CACHEAR.test(u.pathname) || u.pathname.endsWith('/sw.js')) return;
  e.respondWith(caches.open(ESTATICOS).then(function (c) {
    return c.match(r).then(function (hit) {
      var red = fetch(r).then(function (resp) { if (resp && resp.ok && resp.type === 'basic') c.put(r, resp.clone()); return resp; }).catch(function () { return hit; });
      return hit || red;
    });
  }));
});
