/* Theme toggle: Light -> Dark -> System (follows the device). Saved in localStorage. */
(function () {
    var root = document.documentElement;
    var btn = document.getElementById('themeToggle');
    var ORDER = ['light', 'dark', 'system'];
    var LABEL = { light: 'Light theme', dark: 'Dark theme', system: 'System theme' };

    function current() {
        try { var m = localStorage.getItem('vs-theme'); if (m === 'light' || m === 'dark') return m; } catch (e) {}
        return 'system';
    }
    function apply(mode) {
        if (mode === 'system') root.removeAttribute('data-theme');
        else root.setAttribute('data-theme', mode);
        root.setAttribute('data-theme-mode', mode);
        try { if (mode === 'system') localStorage.removeItem('vs-theme'); else localStorage.setItem('vs-theme', mode); } catch (e) {}
        if (btn) {
            var next = ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length];
            btn.setAttribute('aria-label', LABEL[mode] + ' (click for ' + LABEL[next].toLowerCase() + ')');
            btn.title = LABEL[mode] + ' - click for ' + LABEL[next].toLowerCase();
        }
        window.dispatchEvent(new CustomEvent('themechange', { detail: { mode: mode } }));
    }
    apply(current());
    if (btn) btn.addEventListener('click', function () {
        apply(ORDER[(ORDER.indexOf(current()) + 1) % ORDER.length]);
    });
})();
