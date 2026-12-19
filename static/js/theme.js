/* Theme toggle: Light -> Dark -> System (follows the device). Settings come from VSPrefs (see templates/_boot.html). */
(function () {
    var btn = document.getElementById('themeToggle');
    var ORDER = ['light', 'dark', 'system'];
    var LABEL = { light: 'Light theme', dark: 'Dark theme', system: 'System theme' };

    function label(mode) {
        if (!btn) return;
        var next = ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length];
        btn.setAttribute('aria-label', LABEL[mode] + ' (click for ' + LABEL[next].toLowerCase() + ')');
        btn.title = LABEL[mode] + ' - click for ' + LABEL[next].toLowerCase();
    }
    label(VSTheme.mode());

    if (btn) btn.addEventListener('click', function () {
        var mode = ORDER[(ORDER.indexOf(VSTheme.mode()) + 1) % ORDER.length];
        VSPrefs.set('theme', mode);
        VSTheme.apply(mode);
        label(mode);
    });

    // Apps: pick up device theme changes (window regains focus / tab becomes visible)
    window.addEventListener('focus', function () { VSTheme.refresh(); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) VSTheme.refresh(); });
})();
