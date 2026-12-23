// Soporte: pegar capturas de pantalla (Ctrl+V) en el cuadro de texto y mostrar los archivos elegidos.
(function () {
    'use strict';
    function lista(form) {
        var inp = form.querySelector('input[type=file]');
        var cont = form.querySelector('[data-soporte-lista]');
        if (!inp || !cont) return;
        cont.textContent = '';
        Array.prototype.forEach.call(inp.files, function (f) {
            var li = document.createElement('li');
            li.textContent = f.name + ' (' + Math.max(1, Math.round(f.size / 1024)) + ' KB)';
            cont.appendChild(li);
        });
    }
    document.addEventListener('change', function (e) {
        var t = e.target;
        if (t && t.matches && t.matches('input[type=file][data-soporte-archivos]')) lista(t.closest('form') || document);
    });
    document.addEventListener('paste', function (e) {
        var t = e.target;
        if (!t || !t.matches || !t.matches('[data-soporte-pegar]')) return;
        var items = (e.clipboardData && e.clipboardData.files) || [];
        if (!items.length) return;
        var form = t.closest('form') || document;
        var inp = form.querySelector('input[type=file][data-soporte-archivos]');
        if (!inp) return;
        var dt = new DataTransfer();
        Array.prototype.forEach.call(inp.files, function (f) { dt.items.add(f); });
        var n = 0;
        Array.prototype.forEach.call(items, function (f) {
            if (!/^image\//.test(f.type)) return;
            n++;
            dt.items.add(new File([f], 'captura-' + Date.now() + '-' + n + '.' + (f.type.split('/')[1] || 'png'), { type: f.type }));
        });
        if (!n) return;
        e.preventDefault();
        inp.files = dt.files;
        inp.dispatchEvent(new Event('change', { bubbles: true }));
    });
})();
