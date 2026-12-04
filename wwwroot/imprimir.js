// Botón «Imprimir / guardar como PDF»: usa la impresión del navegador (no genera PDF en el servidor).
document.querySelectorAll('[data-imprimir]').forEach(function (b) { b.addEventListener('click', function () { window.print(); }); });
