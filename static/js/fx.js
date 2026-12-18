/* VidaSave FX — falling "data stream" canvas + cursor spotlight on cards */
(function () {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Cursor spotlight
    document.addEventListener('pointermove', (e) => {
        const card = e.target.closest && e.target.closest('.feature-card, .platform-card');
        if (!card) return;
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        card.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });

    if (reduce) return;

    const cv = document.getElementById('stream-bg');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const isDarkNow = () => {
        const t = document.documentElement.getAttribute('data-theme');
        return t ? t === 'dark' : mq.matches;
    };
    let W, H, dpr, parts = [], raf, last = 0;

    function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        W = cv.width = innerWidth * dpr;
        H = cv.height = innerHeight * dpr;
        const n = Math.round(Math.min(70, innerWidth / 18));
        parts = Array.from({ length: n }, () => spawn(true));
    }
    function spawn(anywhere) {
        const s = Math.random();
        return {
            x: Math.random() * W,
            y: anywhere ? Math.random() * H : -40 * dpr,
            len: (14 + s * 46) * dpr,
            w: (1.5 + s * 2) * dpr,
            v: (30 + s * 90) * dpr,       // px per second
            a: .15 + s * .45,
            hue: Math.random() < .25 ? 'lime' : 'green'
        };
    }
    function frame(t) {
        const dt = Math.min((t - last) / 1000, .05); last = t;
        ctx.clearRect(0, 0, W, H);
        const isDark = isDarkNow();
        for (const p of parts) {
            p.y += p.v * dt;
            if (p.y - p.len > H) Object.assign(p, spawn(false), { x: Math.random() * W });
            const c = p.hue === 'lime' ? (isDark ? '198,245,90' : '143,217,31') : (isDark ? '61,220,132' : '0,166,80');
            const g = ctx.createLinearGradient(0, p.y - p.len, 0, p.y);
            g.addColorStop(0, `rgba(${c},0)`);
            g.addColorStop(1, `rgba(${c},${p.a})`);
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.roundRect(p.x, p.y - p.len, p.w, p.len, p.w);
            ctx.fill();
            // bright head
            ctx.fillStyle = `rgba(${c},${Math.min(1, p.a + .3)})`;
            ctx.beginPath(); ctx.arc(p.x + p.w / 2, p.y, p.w * .8, 0, 6.283); ctx.fill();
        }
        raf = requestAnimationFrame(frame);
    }
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) cancelAnimationFrame(raf);
        else { last = performance.now(); raf = requestAnimationFrame(frame); }
    });
    addEventListener('resize', resize);
    resize(); raf = requestAnimationFrame(frame);
})();
