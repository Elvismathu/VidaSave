// DOM Elements
const downloadForm = document.getElementById('downloadForm');
const videoUrl = document.getElementById('videoUrl');
const downloadBtn = document.getElementById('downloadBtn');
const progressContainer = document.getElementById('progressContainer');
const progressFill    = document.getElementById('progressFill');
const progressText    = document.getElementById('progressText');
const progressPercent = document.getElementById('progressPercent');
const progressStats   = document.getElementById('progressStats');
const resultContainer = document.getElementById('resultContainer');
const resultTitle = document.getElementById('resultTitle');
const resultInfo = document.getElementById('resultInfo');
const downloadFileBtn = document.getElementById('downloadFileBtn');
const errorContainer = document.getElementById('errorContainer');
const errorMessage = document.getElementById('errorMessage');
const loadingOverlay = document.getElementById('loadingOverlay');

// State
let currentDownloadData = null;
let currentMode = 'video';

// Format / quality options
const modeRadios    = document.querySelectorAll('input[name="mode"]');
const qualityRadios = document.querySelectorAll('input[name="quality"]');
const qualityRow    = document.getElementById('qualityRow');
const audioNote     = document.getElementById('audioNote');
const getMode    = () => document.querySelector('input[name="mode"]:checked').value;
const getQuality = () => document.querySelector('input[name="quality"]:checked').value;

function syncOptions() {
    const audio = getMode() === 'audio';
    qualityRow.hidden = audio;      // quality applies to video only
    audioNote.hidden  = !audio;
    try { localStorage.setItem('vs-opts', JSON.stringify({ mode: getMode(), quality: getQuality() })); } catch (_) {}
}
(function restoreOptions() {
    try {
        const o = JSON.parse(localStorage.getItem('vs-opts') || 'null');
        if (o) {
            const m = document.querySelector(`input[name="mode"][value="${o.mode}"]`);
            const q = document.querySelector(`input[name="quality"][value="${o.quality}"]`);
            if (m) m.checked = true;
            if (q) q.checked = true;
        }
    } catch (_) {}
    syncOptions();
})();
[...modeRadios, ...qualityRadios].forEach(r => r.addEventListener('change', syncOptions));

// Smooth scroll for navigation
document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', (e) => {
        e.preventDefault();
        const targetId = link.getAttribute('href');
        const targetSection = document.querySelector(targetId);
        
        if (targetSection) {
            targetSection.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }

        // Update active state
        document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
        link.classList.add('active');
    });
});

// Hide messages
function hideAllMessages() {
    progressContainer.style.display = 'none';
    resultContainer.style.display = 'none';
    errorContainer.style.display = 'none';
}

// Show error message
function showError(message) {
    hideAllMessages();

    const errors = {
        'LOGIN_REQUIRED': {
            icon: '🔐',
            title: 'Login Required',
            text: 'YouTube wants proof you\'re signed in.',
            signin: true,
        },
        'AGE_RESTRICTED': {
            icon: '🔞',
            title: 'Age Restricted',
            text: 'This video is age-restricted. Please log into YouTube with an account that has age verification enabled.',
        },
        'PRIVATE_VIDEO': {
            icon: '🔒',
            title: 'Private Video',
            text: 'This video is private and cannot be downloaded.',
        },
        'VIDEO_UNAVAILABLE': {
            icon: '❌',
            title: 'Video Unavailable',
            text: 'This video has been removed or is no longer available.',
        },
        'REGION_BLOCKED': {
            icon: '🌍',
            title: 'Region Blocked',
            text: 'This video is not available in your region.',
        },
    };

    let matched = null;
    for (const [key, val] of Object.entries(errors)) {
        if (message.includes(key)) { matched = val; break; }
    }

    if (matched && matched.signin) {
        const L = window.VIDASAVE_LINKS || {};
        let step1;
        if (window.VIDASAVE_ANDROID) {
            step1 = `<b>Sign in to YouTube</b> inside VidaSave with your Google account, tap <b>Done</b>, then try again.
                <span class="err-actions">
                    <button type="button" class="err-btn" onclick="openAppSignin()">Sign in to YouTube <i class="fas fa-arrow-right"></i></button>
                    <button type="button" class="err-btn solid" onclick="retryDownload()"><i class="fas fa-rotate-right"></i> Try again</button>
                </span>`;
        } else if (window.VIDASAVE_DESKTOP) {
            step1 = `<b>Sign in to YouTube</b> with the same Google account you use for your email, in your browser, then press Download again.
                <span class="err-actions">
                    <a class="err-btn" href="https://www.youtube.com/" target="_blank" rel="noopener">Open YouTube <i class="fas fa-arrow-up-right-from-square"></i></a>
                    <button type="button" class="err-btn solid" onclick="retryDownload()"><i class="fas fa-rotate-right"></i> Try again</button>
                </span>`;
        } else {
            step1 = `<b>Use the VidaSave app.</b> It downloads from your own device, so YouTube doesn't block it.
                <span class="err-actions">
                    <a class="err-btn solid" href="${L.windows || '#get-app'}" rel="noopener"><i class="fab fa-windows"></i> Windows</a>
                    <a class="err-btn solid" href="${L.android || '#get-app'}" rel="noopener"><i class="fab fa-android"></i> Android</a>
                </span>`;
        }
        errorMessage.innerHTML = `
            <strong>${matched.title}</strong>
            <span class="err-text">${matched.text}</span>
            <ol class="signin-steps">
                <li>${step1}</li>
                <li>
                    <b>Still blocked?</b> As a last resort, upload a cookies file.
                    <span class="err-actions"><button type="button" class="err-btn" onclick="openCookiesGuide()"><i class="fas fa-key"></i> Upload cookies.txt</button></span>
                </li>
            </ol>`;
        document.getElementById('cookiesPanel').hidden = false;   // cookie controls only appear now
    } else if (matched) {
        errorMessage.innerHTML = `<strong>${matched.title}</strong><span class="err-text">${matched.text}</span>`;
    } else {
        errorMessage.textContent = message;
    }

    errorContainer.style.display = 'block';
    if (!(matched && matched.signin)) setTimeout(() => errorContainer.style.display = 'none', 9000);
}

function openAppSignin() { fetch('/api/open-signin', { method: 'POST' }); }
function retryDownload() { errorContainer.style.display = 'none'; downloadForm.requestSubmit(); }

// Show progress
function showProgress(text = 'Processing…', pct = 0, stats = {}) {
    hideAllMessages();
    progressContainer.style.display = 'block';
    progressText.textContent     = text;
    progressFill.style.width     = pct + '%';
    progressPercent.textContent  = pct > 0 ? pct + '%' : '';

    // Build stats row
    const parts = [];
    if (stats.size)       parts.push(`<div class="progress-stat"><i class="fas fa-file-video"></i> Size: <span>${stats.size}</span></div>`);
    if (stats.downloaded) parts.push(`<div class="progress-stat"><i class="fas fa-download"></i> Downloaded: <span>${stats.downloaded}</span></div>`);
    if (stats.speed)      parts.push(`<div class="progress-stat"><i class="fas fa-tachometer-alt"></i> Speed: <span>${stats.speed}</span></div>`);
    if (stats.eta)        parts.push(`<div class="progress-stat"><i class="fas fa-clock"></i> ETA: <span>${stats.eta}</span></div>`);
    progressStats.innerHTML = parts.join('');
}

// SSE progress listener
let activeSource = null;

function listenProgress(taskId) {
    if (activeSource) { activeSource.close(); activeSource = null; }
    activeSource = new EventSource('/api/progress/' + taskId);

    activeSource.onmessage = (e) => {
        const d = JSON.parse(e.data);

        if (d.status === 'starting' || d.status === 'downloading') {
            showProgress(currentMode === 'audio' ? 'Downloading audio…' : 'Downloading…', d.percent || 0, {
                size:        d.size,
                downloaded:  d.downloaded,
                speed:       d.speed,
                eta:         d.eta,
            });

        } else if (d.status === 'merging') {
            showProgress(currentMode === 'audio' ? 'Converting to MP3…' : 'Merging video + audio…', 99, {});

        } else if (d.status === 'done') {
            activeSource.close(); activeSource = null;
            animateButton(downloadBtn, 'success');
            showResult(currentMode === 'audio' ? 'Your MP3 is ready' : 'Your video is ready', `File size: ${d.size || 'unknown'}`);
            currentDownloadData = { filename: d.filename };

        } else if (d.status === 'error') {
            activeSource.close(); activeSource = null;
            animateButton(downloadBtn, 'reset');
            showError(d.error || 'Download failed.');
        }
    };

    activeSource.onerror = () => {
        if (activeSource) { activeSource.close(); activeSource = null; }
        animateButton(downloadBtn, 'reset');
        showError('Lost connection to server. Please try again.');
    };
}

// Show result
function showResult(title, info) {
    hideAllMessages();
    document.querySelectorAll('.open-folder-btn').forEach(b => b.remove());
    resultContainer.style.display = 'block';
    resultTitle.textContent = title;
    resultInfo.textContent = info;
}

// Show loading overlay


// Hide loading overlay


// Validate URL
function validateUrl(url) {
    try {
        const urlObj = new URL(url);
        const validPlatforms = [
            'youtube.com',
            'youtu.be',
            'facebook.com',
            'fb.watch',
            'instagram.com'
        ];
        
        return validPlatforms.some(platform => 
            urlObj.hostname.includes(platform)
        );
    } catch {
        return false;
    }
}

// Detect platform from URL
function detectPlatform(url) {
    if (url.includes('youtube.com') || url.includes('youtu.be')) {
        return 'YouTube';
    } else if (url.includes('facebook.com') || url.includes('fb.watch')) {
        return 'Facebook';
    } else if (url.includes('instagram.com')) {
        return 'Instagram';
    }
    return 'Unknown';
}

// Get platform icon
function getPlatformIcon(platform) {
    const icons = {
        'youtube': 'fab fa-youtube',
        'facebook': 'fab fa-facebook',
        'instagram': 'fab fa-instagram'
    };
    return icons[platform.toLowerCase()] || 'fas fa-video';
}

// Animate button
function animateButton(button, state) {
    if (state === 'loading') {
        button.disabled = true;
        button.querySelector('.star-inner').innerHTML = '<i class="fas fa-spinner fa-spin"></i><span>Processing...</span>';
    } else if (state === 'success') {
        button.disabled = false;
        button.querySelector('.star-inner').innerHTML = '<i class="fas fa-check"></i><span>Success!</span>';
        setTimeout(() => {
            button.querySelector('.star-inner').innerHTML = '<i class="fas fa-download"></i><span>Download</span>';
        }, 2000);
    } else {
        button.disabled = false;
        button.querySelector('.star-inner').innerHTML = '<i class="fas fa-download"></i><span>Download</span>';
    }
}

// Handle form submission
downloadForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const url = videoUrl.value.trim();
    if (!url) return showError('Please enter a video URL');
    if (!validateUrl(url)) return showError('Invalid URL. Please enter a valid YouTube, Facebook, or Instagram URL');

    currentMode = getMode();
    animateButton(downloadBtn, 'loading');
    showProgress('Starting download…', 0, {});

    try {
        const res  = await fetch('/api/download', {
            method:  'POST',
            headers: { 'Content-Type': 'application/json' },
            body:    JSON.stringify({ url, mode: currentMode, quality: getQuality() }),
        });
        const data = await res.json();
        if (!data.success) throw new Error(data.error || 'Failed to start download');

        // Connect to SSE stream for live progress
        listenProgress(data.task_id);

    } catch (error) {
        showError(error.message || 'An error occurred');
        animateButton(downloadBtn, 'reset');
    }
});

// Handle download file button
downloadFileBtn.addEventListener('click', async () => {
    if (!currentDownloadData || !currentDownloadData.filename) return;

    const filename = currentDownloadData.filename;
    downloadFileBtn.disabled = true;
    downloadFileBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving…';

    if (window.VIDASAVE_DESKTOP) {
        try {
            const r = await fetch('/api/save-local', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ filename }),
            });
            const d = await r.json();
            if (!d.success) throw new Error(d.error || 'Could not save');
            showResult('Saved to your Downloads folder', d.path);
            const open = document.createElement('button');
            open.type = 'button'; open.className = 'err-btn open-folder-btn';
            open.innerHTML = '<i class="fas fa-folder-open"></i> Show folder';
            open.style.cssText = 'margin-top:14px;color:var(--accent);border-color:var(--brand)';
            open.onclick = () => fetch('/api/open-folder', { method: 'POST' });
            resultInfo.after(open);
        } catch (err) {
            showError('Could not save file: ' + err.message);
        } finally {
            downloadFileBtn.disabled = false;
            downloadFileBtn.innerHTML = '<i class="fas fa-download"></i> Download File';
        }
        return;
    }

    try {
        // Fetch as blob — most reliable cross-browser save method
        const response = await fetch(`/api/download-file/${encodeURIComponent(filename)}`);
        if (!response.ok) throw new Error(`Server error: ${response.status}`);

        const blob = await response.blob();
        const url  = URL.createObjectURL(blob);
        const a    = document.createElement('a');
        a.href     = url;
        a.download = filename;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 5000);

        showResult('✅ Saved!', 'Check your Downloads folder.');
    } catch (err) {
        showError('Could not save file: ' + err.message);
    } finally {
        downloadFileBtn.disabled = false;
        downloadFileBtn.innerHTML = '<i class="fas fa-download"></i> Download File';
    }
});

// Input validation with debounce
let validationTimeout;
videoUrl.addEventListener('input', (e) => {
    clearTimeout(validationTimeout);
    
    validationTimeout = setTimeout(() => {
        const url = e.target.value.trim();
        
        if (url) {
            if (validateUrl(url)) {
                videoUrl.style.borderColor = 'var(--success)';
            } else {
                videoUrl.style.borderColor = 'var(--danger)';
            }
        } else {
            videoUrl.style.borderColor = 'var(--border)';
        }
    }, 500);
});

// Clear input on focus
videoUrl.addEventListener('focus', () => {
    hideAllMessages();
});

// Platform badge hover effect
document.querySelectorAll('.platform-badge').forEach(badge => {
    badge.addEventListener('click', () => {
        const platform = badge.querySelector('span').textContent.toLowerCase();
        let exampleUrl = '';
        
        switch(platform) {
            case 'youtube':
                exampleUrl = 'https://www.youtube.com/watch?v=...';
                break;
            case 'facebook':
                exampleUrl = 'https://www.facebook.com/...';
                break;
            case 'instagram':
                exampleUrl = 'https://www.instagram.com/p/...';
                break;
        }
        
        videoUrl.value = exampleUrl;
        videoUrl.focus();
        videoUrl.select();
    });
});

// Intersection Observer for scroll animations
const observerOptions = {
    threshold: 0.1,
    rootMargin: '0px 0px -50px 0px'
};

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.style.opacity = '1';
            entry.target.style.transform = 'translateY(0)';
        }
    });
}, observerOptions);

// Observe feature cards
document.querySelectorAll('.feature-card, .platform-card').forEach(card => {
    card.style.opacity = '0';
    card.style.transform = 'translateY(30px)';
    card.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
    observer.observe(card);
});

// Paste detection
videoUrl.addEventListener('paste', (e) => {
    setTimeout(() => {
        const url = videoUrl.value.trim();
        if (validateUrl(url)) {
            // Show platform detected notification
            const platform = detectPlatform(url);
            showProgress(`${platform} video detected! Click download to continue.`, 0);
            
            setTimeout(() => {
                hideAllMessages();
            }, 3000);
        }
    }, 100);
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    // Ctrl/Cmd + V to focus input
    if ((e.ctrlKey || e.metaKey) && e.key === 'v') {
        if (document.activeElement !== videoUrl) {
            e.preventDefault();
            videoUrl.focus();
        }
    }
    
    // Enter to submit when input is focused
    if (e.key === 'Enter' && document.activeElement === videoUrl) {
        downloadForm.dispatchEvent(new Event('submit'));
    }
    
    // Escape to clear
    if (e.key === 'Escape') {
        videoUrl.value = '';
        hideAllMessages();
        videoUrl.blur();
    }
});

// Copy to clipboard functionality
function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        // Show success notification
        const notification = document.createElement('div');
        notification.textContent = 'Copied to clipboard!';
        notification.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            background: var(--success);
            color: white;
            padding: 15px 25px;
            border-radius: 10px;
            box-shadow: var(--shadow-lg);
            z-index: 10000;
            animation: slideInRight 0.3s ease;
        `;
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.style.animation = 'slideOutRight 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }, 2000);
    });
}

// Add animation keyframes dynamically
const style = document.createElement('style');
style.textContent = `
    @keyframes slideInRight {
        from {
            transform: translateX(400px);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOutRight {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(400px);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

// Page load animation
window.addEventListener('load', () => {
    document.body.style.opacity = '0';
    setTimeout(() => {
        document.body.style.transition = 'opacity 0.5s ease';
        document.body.style.opacity = '1';
    }, 100);
});

// Handle online/offline status
window.addEventListener('online', () => {
    showError('Connection restored!');
    setTimeout(() => hideAllMessages(), 2000);
});

window.addEventListener('offline', () => {
    showError('No internet connection. Please check your network.');
});

// Console welcome message
console.log('%c🎥 Video Downloader', 'font-size: 24px; font-weight: bold; color: #6366f1;');
console.log('%cWelcome! Download videos from YouTube, Facebook, and Instagram.', 'font-size: 14px; color: #64748b;');
console.log('%cBuilt with ❤️', 'font-size: 12px; color: #ef4444;');
// ── Cookies status & upload ───────────────────────────────────────────────────
async function checkCookiesStatus() {
    try {
        const res  = await fetch('/cookies-status');
        const data = await res.json();
        const dot   = document.getElementById('cookiesDot');
        const label = document.getElementById('cookiesLabel');
        if (data.cookies_loaded) {
            dot.className   = 'cookies-dot active';
            label.textContent = 'YouTube cookies loaded';
            document.getElementById('cookiesPanel').hidden = false;
            label.style.color = '#3EB489';
        } else {
            dot.className   = 'cookies-dot inactive';
            label.textContent = 'No cookies.txt uploaded yet';
            label.style.color = '#f59e0b';
        }
    } catch (e) {
        console.log('Could not check cookies status');
    }
}

document.getElementById('cookiesFileInput').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('cookies', file);
    try {
        const res  = await fetch('/upload-cookies', { method: 'POST', body: formData });
        const data = await res.json();
        if (data.success) {
            checkCookiesStatus();
            showProgress('cookies.txt uploaded! YouTube bot detection bypassed.', 100, '');
            setTimeout(hideAll, 3000);
        } else {
            showError('Failed to upload cookies: ' + data.error);
        }
    } catch (err) {
        showError('Upload failed: ' + err.message);
    }
    // Reset input so same file can be re-uploaded
    e.target.value = '';
});

// Check on page load
checkCookiesStatus();

// ── Info Toast ────────────────────────────────────────────────────────────────
(function () {
    const toast     = document.getElementById('infoToast');
    const closeBtn  = document.getElementById('infoToastClose');
    if (!toast) return;

    // Show after 2.5s with slow slide-in
    setTimeout(() => toast.classList.add('show'), 2500);

    // Auto-hide after 9s
    setTimeout(() => {
        toast.classList.remove('show');
        toast.classList.add('hide');
    }, 9500);

    // Manual close
    closeBtn.addEventListener('click', () => {
        toast.classList.remove('show');
        toast.classList.add('hide');
    });
})();


// ── Cookies guide dialog ────────────────────────────────
const cookiesGuide = document.getElementById('cookiesGuide');
const cookiesInput = document.getElementById('cookiesFileInput');
function openCookiesGuide() { if (cookiesGuide && !cookiesGuide.open) cookiesGuide.showModal(); }
document.getElementById('cookiesHelpBtn').addEventListener('click', openCookiesGuide);
document.getElementById('guideClose').addEventListener('click', () => cookiesGuide.close());
cookiesGuide.addEventListener('click', (e) => { if (e.target === cookiesGuide) cookiesGuide.close(); });

const guideDrop = document.getElementById('guideDrop');
guideDrop.addEventListener('click', () => cookiesInput.click());
guideDrop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cookiesInput.click(); } });
['dragenter', 'dragover'].forEach(ev => guideDrop.addEventListener(ev, (e) => { e.preventDefault(); guideDrop.classList.add('over'); }));
['dragleave', 'drop'].forEach(ev => guideDrop.addEventListener(ev, (e) => { e.preventDefault(); guideDrop.classList.remove('over'); }));
guideDrop.addEventListener('drop', (e) => {
    if (!e.dataTransfer.files.length) return;
    cookiesInput.files = e.dataTransfer.files;
    cookiesInput.dispatchEvent(new Event('change'));
});
// Close the guide as soon as a file is chosen (the main handler uploads it)
cookiesInput.addEventListener('change', () => { if (cookiesInput.files.length && cookiesGuide.open) cookiesGuide.close(); });


// ── Desktop app: open external links in the system browser ──
if (window.VIDASAVE_DESKTOP) {
    document.addEventListener('click', (e) => {
        const a = e.target.closest && e.target.closest('a[href^="http"]');
        if (!a) return;
        e.preventDefault();
        fetch('/api/open-external', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: a.href }),
        });
    });
}
