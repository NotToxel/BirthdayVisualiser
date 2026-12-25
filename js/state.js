const savedReportElement = document.getElementById('saved-report');
const savedReport = savedReportElement ? JSON.parse(savedReportElement.textContent) : null;
const reportTemplate = savedReport ? null : document.documentElement.cloneNode(true);
const libraryUrls = {
    papa: 'https://cdnjs.cloudflare.com/ajax/libs/PapaParse/5.4.1/papaparse.min.js',
    vis: 'https://cdnjs.cloudflare.com/ajax/libs/vis/4.21.0/vis.min.js',
    chart: 'https://cdn.jsdelivr.net/npm/chart.js@4.5.0/dist/chart.umd.min.js'
};

// --- Globals ---
let allContacts=[], filteredContacts=[], missingContacts=[], yearlessContacts=[];
let timeline=null, chartInstances={}, activeTags=new Set(), activeMonths=new Set();
let timelineViewInitialized = false;
let timelineGroupingEnabled = savedReport?.timelineGroupingEnabled ?? (localStorage.getItem('timelineGroupingEnabled') !== 'false');
let timelineGroupingSensitivity = savedReport?.timelineGroupingSensitivity ?? (Number(localStorage.getItem('timelineGroupingSensitivity')) || 1.5);
let timelinePhotoSize = savedReport?.timelinePhotoSize ?? (localStorage.getItem('timelinePhotoSize') === 'adaptive' ? 'adaptive' : 'full');
let timelineContactItems = [], timelineNeedleItems = [], timelineClusterSignature = '';
let timelineClusterContacts = new Map();
let missingActiveTags = new Set();
let lastModalOpenTime = 0;
let contactModalReturnFocus = null;
let settingsModalReturnFocus = null;
let showWesternZodiac = savedReport?.showWesternZodiac ?? (localStorage.getItem('showWesternZodiac') !== 'false');
let showChineseZodiac = savedReport?.showChineseZodiac ?? (localStorage.getItem('showChineseZodiac') !== 'false');
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function avatarFor(name) {
    const initials = String(name || '?').trim().split(/\s+/).slice(0, 2).map(part => part[0] || '').join('').toUpperCase();
    const safe = initials.replace(/[^A-Z0-9]/g, '') || '?';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><rect width="80" height="80" rx="40" fill="#dcece1"/><text x="40" y="49" text-anchor="middle" font-family="Outfit,Inter,sans-serif" font-size="27" font-weight="700" fill="#276c58">${safe}</text></svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
function normalizePhoto(value) {
    const photo = String(value || '').split(':::')[0].trim();
    if (/^data:image\/(?:png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i.test(photo)) return photo;
    try {
        const url = new URL(photo);
        if (url.protocol === 'https:' || url.protocol === 'http:') return url.href;
    } catch (_) { /* Use initials when the URL is invalid. */ }
    return '';
}
document.getElementById('m-img').onerror = function() { this.onerror = null; this.src = avatarFor(document.getElementById('m-name').innerText); };
const SC_PAD = 50;
let calendarMonth = new Date().getMonth() + 1;
let calendarYear = new Date().getFullYear();
let calendarStartOfWeek = savedReport?.calendarStartOfWeek ?? (localStorage.getItem('calendarStartOfWeek') || 'Monday');
let reportGeneratedAt = null;
let reportSource = null;

const compactScreen = matchMedia('(max-width: 900px), (max-width: 1024px) and (max-height: 540px)');
const libraries = new Map();
function loadLibrary(key) {
    const globalName = { chart: 'Chart', papa: 'Papa', vis: 'vis' }[key];
    if (window[globalName]) return Promise.resolve();
    if (!libraries.has(key)) {
        libraries.set(key, new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = libraryUrls[key];
            script.onload = resolve;
            script.onerror = () => {
                libraries.delete(key);
                reject(new Error('A required library could not load. Check your connection and try again.'));
            };
            document.head.appendChild(script);
        }));
    }
    return libraries.get(key);
}
