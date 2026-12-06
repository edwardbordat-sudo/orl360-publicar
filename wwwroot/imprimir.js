// Botón «Imprimir / guardar como PDF»: usa la impresión del navegador (no genera PDF en el servidor).
document.querySelectorAll('[data-imprimir]').forEach(function (b) { b.addEventListener('click', function () { window.print(); }); });
// Al cerrar la atención se llega aquí con ?imprimir=1: se abre el cuadro de impresión solo (una vez cargado el documento).
var auto = document.querySelector('[data-imprimir][data-auto="1"]'); if (auto) setTimeout(function () { window.print(); }, 600);
