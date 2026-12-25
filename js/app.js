const insights = document.getElementById('upcoming-insights');
insights.open = !compactScreen.matches;
compactScreen.addEventListener('change', () => { insights.open = !compactScreen.matches; });

// --- Init ---
if (savedReport?.dark ?? (localStorage.getItem('theme') === 'dark')) {
    document.body.classList.add('dark');
    const navIcon = document.getElementById('theme-icon');
    const landingIcon = document.getElementById('landing-theme-icon');
    if (navIcon) navIcon.className = 'fa-solid fa-sun';
    if (landingIcon) landingIcon.className = 'fa-solid fa-sun';
}
document.getElementById('cal-opt-mon').classList.toggle('active', calendarStartOfWeek === 'Monday');
document.getElementById('cal-opt-sun').classList.toggle('active', calendarStartOfWeek === 'Sunday');
document.getElementById('cal-opt-mon').setAttribute('aria-pressed', String(calendarStartOfWeek === 'Monday'));
document.getElementById('cal-opt-sun').setAttribute('aria-pressed', String(calendarStartOfWeek === 'Sunday'));
document.getElementById('timeline-group-toggle').setAttribute('aria-pressed', String(timelineGroupingEnabled));
document.getElementById('timeline-group-sensitivity').value = String(timelineGroupingSensitivity);
document.getElementById('timeline-photo-size').value = timelinePhotoSize;
document.getElementById('upload-input').addEventListener('change', parseFile);
let searchTimer;
document.getElementById('name-search').addEventListener('input', e => {
    const clearBtn = document.getElementById('search-clear');
    if (clearBtn) clearBtn.style.display = e.target.value ? 'block' : 'none';
    clearTimeout(searchTimer);
    searchTimer = setTimeout(applyFilters, 120);
});

let lastCalScrollTime = 0;
document.getElementById('calendar-container').addEventListener('wheel', (e) => {
    const photosWrap = e.target.closest('.cal-photos-wrap');
    if (photosWrap && photosWrap.scrollHeight > photosWrap.clientHeight) {
        return;
    }
    if (compactScreen.matches) return;
    e.preventDefault();
    const now = Date.now();
    if (now - lastCalScrollTime < 300) return;
    if (Math.abs(e.deltaY) < 10) return;

    if (e.deltaY > 0) {
        navigateCalendar(1);
    } else {
        navigateCalendar(-1);
    }
    lastCalScrollTime = now;
}, { passive: false });

document.addEventListener('click', e => {
    if(!e.target.closest('.filter-dropdown')) {
        closeFilterMenus();
    }
});

// --- Escape key closes modal ---
document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
        closeFilterMenus();
        const jumpPanel = document.getElementById('cal-quick-jump-panel');
        if (jumpPanel.style.display === 'flex') toggleQuickJump();
    }
    if (e.key === 'Escape') closeModal();
    if (e.key !== 'Tab') return;
    const contactModal = document.getElementById('contact-modal');
    const settingsModal = document.getElementById('settings-modal');
    const modal = contactModal.style.display === 'flex' ? contactModal : settingsModal.style.display === 'block' ? settingsModal : null;
    if (!modal) return;
    const focusables = [...modal.querySelectorAll('button, select, a[href], summary')].filter(el => el.getClientRects().length);
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});

// --- Drag and Drop ---
const dropZone = document.getElementById('drop-zone');
dropZone.addEventListener('dragenter', e => {
    e.preventDefault();
    dropZone.classList.add('dragover');
});
dropZone.addEventListener('dragover', e => {
    e.preventDefault();
    dropZone.classList.add('dragover');
});
dropZone.addEventListener('dragleave', e => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
});
dropZone.addEventListener('drop', e => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    const file = e.dataTransfer.files[0];
    if (file) {
        const ext = file.name.toLowerCase();
        if (ext.endsWith('.csv') || ext.endsWith('.vcf') || ext.endsWith('.vcard')) {
            processUploadedFile(file);
        } else {
            showUploadError("Invalid file type. Please upload a CSV file (.csv) or VCF file (.vcf, .vcard).");
        }
    }
});

// --- Clipboard Paste Listener ---
document.addEventListener('paste', e => {
    const landing = document.getElementById('landing-screen');
    if (landing && !landing.classList.contains('hidden')) {
        // Check if pasting a file
        const items = (e.clipboardData || e.originalEvent?.clipboardData)?.items;
        if (items) {
            for (let i = 0; i < items.length; i++) {
                const item = items[i];
                if (item.kind === 'file') {
                    const file = item.getAsFile();
                    if (file) {
                        const ext = file.name.toLowerCase();
                        if (ext.endsWith('.csv') || ext.endsWith('.vcf') || ext.endsWith('.vcard')) {
                            processUploadedFile(file);
                            return;
                        }
                    }
                }
            }
        }
        // Check if pasting raw text
        const text = (e.clipboardData || window.clipboardData).getData('text');
        if (text && text.trim().length > 0) {
            processPastedText(text);
        }
    }
});
function initUI() {
    const tags = new Set(); allContacts.forEach(c=>c.tags.forEach(t=>tags.add(t)));
    buildFilters(Array.from(tags).sort());
    document.getElementById('loading').style.display='none';
    document.getElementById('app-container').style.display='flex';
    updateBuildInfoUI();
    requestAnimationFrame(() => {
        if (savedReport) document.getElementById('timeline-view').classList.remove('active');
        applyFilters();
        if (savedReport) setTab(savedReport.tab);
        document.getElementById('app-container').classList.add('visible');
    });
}

let activeSubTab = 'overview';
function setSubTab(tab) {
    activeSubTab = tab;
    document.querySelectorAll('.sub-tab').forEach(e => e.classList.remove('active'));
    document.querySelectorAll('.sub-view').forEach(e => e.classList.remove('active'));

    const el = document.querySelector(`.sub-tab[onclick="setSubTab('${tab}')"]`);
    if (el) el.classList.add('active');

    const view = document.getElementById(`sub-view-${tab}`);
    if (view) view.classList.add('active');

    if (tab !== 'cloud') stopBubbleLoop();
    if (window.Chart) requestAnimationFrame(updateStats);
}

function getZodiacSign(m, d) {
    const dates = [20, 19, 21, 20, 21, 21, 23, 23, 23, 23, 22, 22];
    const signs = ["Capricorn", "Aquarius", "Pisces", "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn"];
    return d < dates[m - 1] ? signs[m - 1] : signs[m];
}

const CHINESE_ZODIACS = ["Rat", "Ox", "Tiger", "Rabbit", "Dragon", "Snake", "Horse", "Goat", "Monkey", "Rooster", "Dog", "Pig"];
const CHINESE_EMOJIS = { "Rat":"🐀", "Ox":"🐂", "Tiger":"🐅", "Rabbit":"🐇", "Dragon":"🐉", "Snake":"🐍", "Horse":"🐎", "Goat":"🐐", "Monkey":"🐒", "Rooster":"🐓", "Dog":"🐕", "Pig":"🐖" };

function getChineseZodiac(y) {
    if (!y) return "N/A";
    const index = (y - 1900) % 12;
    return CHINESE_ZODIACS[index < 0 ? index + 12 : index];
}

function getChineseZodiacEmoji(sign) {
    return CHINESE_EMOJIS[sign] || "❓";
}

function refreshActiveModal() {
    const modalBackdrop = document.getElementById('modal-backdrop');
    const contactModal = document.getElementById('contact-modal');
    if (modalBackdrop.style.display === 'flex' && contactModal.style.display === 'flex') {
        const name = document.getElementById('m-name').innerText;
        const contact = allContacts.find(c => c.name === name);
        if (contact) showModal(contact);
    }
}

function openSettingsModal() {
    const opener = document.activeElement?.matches('button, a[href], [tabindex]') ? document.activeElement : null;
    closeModal();
    settingsModalReturnFocus = opener;
    document.getElementById('modal-backdrop').style.display = 'flex';
    document.getElementById('settings-modal').style.display = 'block';
    updateSettingsModalUI();
    document.querySelector('#settings-modal .settings-close').focus({ preventScroll: true });
}

function openSettingsModalFromDrawer() {
    toggleMobileMoreMenu();
    openSettingsModal();
}

function closeSettingsModal() {
    closeModal();
}

function setWesternZodiacOpt(show) {
    if (showWesternZodiac !== show) {
        showWesternZodiac = show;
        localStorage.setItem('showWesternZodiac', showWesternZodiac);
        updateStats();
        refreshActiveModal();
    }
    updateSettingsModalUI();
}

function setChineseZodiacOpt(show) {
    if (showChineseZodiac !== show) {
        showChineseZodiac = show;
        localStorage.setItem('showChineseZodiac', showChineseZodiac);
        updateStats();
        refreshActiveModal();
    }
    updateSettingsModalUI();
}

function setThemeOpt(mode) {
    const isCurrentlyDark = document.body.classList.contains('dark');
    if ((mode === 'dark' && !isCurrentlyDark) || (mode === 'light' && isCurrentlyDark)) {
        toggleDark();
    }
    updateSettingsModalUI();
}

function updateSettingsModalUI() {
    const isDark = document.body.classList.contains('dark');
    const markActive = (button, active) => {
        if (!button) return;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
    };

    const btnLight = document.getElementById('opt-theme-light');
    const btnDark = document.getElementById('opt-theme-dark');
    markActive(btnLight, !isDark);
    markActive(btnDark, isDark);

    const btnWestShow = document.getElementById('opt-west-show');
    const btnWestHide = document.getElementById('opt-west-hide');
    markActive(btnWestShow, showWesternZodiac);
    markActive(btnWestHide, !showWesternZodiac);

    const btnChinShow = document.getElementById('opt-chinese-show');
    const btnChinHide = document.getElementById('opt-chinese-hide');
    markActive(btnChinShow, showChineseZodiac);
    markActive(btnChinHide, !showChineseZodiac);

}

function toggleMobileMoreMenu() {
    const drawer = document.getElementById('mobile-more-menu');
    const backdrop = document.getElementById('mobile-drawer-backdrop');
    if (!drawer || !backdrop) return;
    const moreButton = document.querySelector('.mobile-nav-item[aria-controls="mobile-more-menu"]');

    const isOpen = drawer.getAttribute('aria-hidden') === 'false';
    if (isOpen) {
        drawer.classList.remove('open');
        drawer.setAttribute('aria-hidden', 'true');
        drawer.inert = true;
        moreButton?.setAttribute('aria-expanded', 'false');
        backdrop.style.opacity = '0';
        setTimeout(() => backdrop.style.display = 'none', 200);
        moreButton?.focus();
    } else {
        backdrop.style.display = 'block';
        drawer.setAttribute('aria-hidden', 'false');
        drawer.inert = false;
        moreButton?.setAttribute('aria-expanded', 'true');
        requestAnimationFrame(() => {
            if (drawer.getAttribute('aria-hidden') !== 'false') return;
            backdrop.style.opacity = '1';
            drawer.classList.add('open');
            drawer.querySelector('.drawer-close')?.focus();
        });
    }
}
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && document.getElementById('mobile-more-menu').classList.contains('open')) toggleMobileMoreMenu();
});

function selectDrawerTab(t) {
    setTab(t);
    toggleMobileMoreMenu();
}

function getZodiacEmoji(sign) {
    const map = { "Aries":"♈", "Taurus":"♉", "Gemini":"♊", "Cancer":"♋", "Leo":"♌", "Virgo":"♍", "Libra":"♎", "Scorpio":"♏", "Sagittarius":"♐", "Capricorn":"♑", "Aquarius":"♒", "Pisces":"♓" };
    return map[sign] || "";
}

function getGeneration(y) {
    if (y >= 2013) return "Gen Alpha";
    if (y >= 1997) return "Gen Z";
    if (y >= 1981) return "Millennials";
    if (y >= 1965) return "Gen X";
    if (y >= 1946) return "Boomers";
    return "Silent Gen";
}

function daysUntilBirthday(m, d) {
    const today = new Date();
    const currentYear = today.getFullYear();
    let bday = new Date(currentYear, m - 1, d);
    today.setHours(0,0,0,0);
    bday.setHours(0,0,0,0);
    if (bday < today) {
        bday.setFullYear(currentYear + 1);
    }
    const diffTime = bday - today;
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

function getAgeAsOfToday(c) {
    if (!c.hasYear) return null;
    const today = new Date();
    const hasBday = (c.m >= 1 && c.m <= 12 && c.d >= 1 && c.d <= 31);
    if (!hasBday) {
        return today.getFullYear() - c.y;
    }
    let age = today.getFullYear() - c.y;
    const monthDiff = (today.getMonth() + 1) - c.m;
    const dayDiff = today.getDate() - c.d;
    if (monthDiff < 0 || (monthDiff === 0 && dayDiff < 0)) {
        age--;
    }
    return age;
}

function setTab(t) {
    document.querySelectorAll('.view').forEach(e=>e.classList.remove('active'));
    document.querySelectorAll('nav .tab').forEach(e=>e.classList.remove('active'));

    // Mobile bottom navigation active class updates
    document.querySelectorAll('.mobile-nav-item').forEach(e => e.classList.remove('active'));
    const mobileNavItem = document.querySelector(`.mobile-nav-item[onclick*="setTab('${t}')"]`);
    if (mobileNavItem) {
        mobileNavItem.classList.add('active');
    } else if (t === 'same' || t === 'missing') {
        const moreBtn = document.querySelector(`.mobile-nav-item[onclick*="toggleMobileMoreMenu"]`);
        if (moreBtn) moreBtn.classList.add('active');
    }

    const viewIdMap = {
        'timeline': 'timeline-view',
        'calendar': 'calendar-view',
        'upcoming': 'upcoming-view',
        'stats': 'stats-view',
        'same': 'same-bday-view',
        'missing': 'missing-view'
    };
    const viewId = viewIdMap[t] || `${t}-view`;
    const viewEl = document.getElementById(viewId);
    if (viewEl) viewEl.classList.add('active');

    const topTab = document.querySelector(`.tab[onclick="setTab('${t}')"]`);
    if (topTab) topTab.classList.add('active');

    const fb = document.getElementById('filter-bar');
    fb.style.display = (t==='timeline'||t==='stats'||t==='same'||t==='calendar'||t==='upcoming')?'flex':'none';

    if (t === 'timeline') refreshTimeline();
    if (t === 'missing') renderMissing();
    if(t==='calendar') { renderCalendar(); } else { document.getElementById('cal-quick-jump-panel').style.display = 'none'; document.getElementById('btn-quick-jump').setAttribute('aria-expanded', 'false'); }
    if(t==='upcoming') { renderUpcoming(); }
    if(t==='stats') {
        setSubTab(activeSubTab);
        loadLibrary('chart').then(() => {
            if (document.getElementById('stats-view').classList.contains('active')) updateStats();
        }).catch(error => {
            document.getElementById('stats-no-results').style.display = 'flex';
            document.getElementById('stats-no-results').querySelector('.no-results-desc').textContent = error.message;
            document.getElementById('stats-content').style.display = 'none';
        });
    } else { stopBubbleLoop(); }
    if(t==='same') { setTimeout(() => renderSame(), 50); }
}

function toggleDark() {
    document.body.classList.toggle('dark');
    const isDark = document.body.classList.contains('dark');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
    const cls = isDark ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
    const navIcon = document.getElementById('theme-icon');
    const landingIcon = document.getElementById('landing-theme-icon');
    if (navIcon) navIcon.className = cls;
    if (landingIcon) landingIcon.className = cls;
    updateSettingsModalUI();
    drawHeatmap(); drawScrubber();
    if (allContacts.length > 0 && window.Chart && document.getElementById('stats-view').classList.contains('active')) updateStats();
    if (typeof drawBubbles === 'function' && typeof bubbles !== 'undefined' && bubbles.length) drawBubbles();
}
function newAnalysis() { if(confirm("Start a new analysis?")) location.reload(); }
if (savedReport) {
    const restorePhoto = contact => ({ ...contact, photo: savedReport.photos?.[contact.photo] ?? contact.photo });
    allContacts = savedReport.contacts.map(restorePhoto);
    missingContacts = savedReport.missing.map(restorePhoto);
    yearlessContacts = allContacts.filter(contact => !contact.hasYear);
    reportGeneratedAt = savedReport.reportGeneratedAt;
    reportSource = savedReport.reportSource;
    activeTags = new Set(savedReport.activeTags);
    activeMonths = new Set(savedReport.activeMonths);
    missingActiveTags = new Set(savedReport.missingActiveTags);
    calendarMonth = savedReport.calendarMonth;
    calendarYear = savedReport.calendarYear;
    activeSubTab = savedReport.subTab;
    const search = document.getElementById('name-search');
    search.value = savedReport.search;
    if (search.value) document.getElementById('search-clear').style.display = 'block';
    document.getElementById('landing-screen').classList.add('hidden');
    initUI();
    updateBadges();
    updateMissingBadges();
}
