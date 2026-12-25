// --- Timeline ---
function escapeTimelineHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}
function toggleTimelineGrouping() {
    timelineGroupingEnabled = !timelineGroupingEnabled;
    localStorage.setItem('timelineGroupingEnabled', String(timelineGroupingEnabled));
    document.getElementById('timeline-group-toggle').setAttribute('aria-pressed', String(timelineGroupingEnabled));
    updateTimelineAvatarSize();
    renderTimelineItems(true);
    scheduleRepositionAll();
}
function setTimelineGroupingSensitivity(value) {
    timelineGroupingSensitivity = Number(value);
    localStorage.setItem('timelineGroupingSensitivity', value);
    updateTimelineAvatarSize();
    renderTimelineItems();
    scheduleRepositionAll();
}
function setTimelinePhotoSize(value) {
    timelinePhotoSize = value;
    localStorage.setItem('timelinePhotoSize', value);
    updateTimelineAvatarSize();
    renderTimelineItems(true);
    scheduleLayoutTimeline();
}
function layoutTimelineClusters() {
    const host = document.getElementById('timeline-vis');
    const bounds = host.getBoundingClientRect();
    if (!bounds.width) return;
    const left = bounds.left + 8;
    const right = bounds.right - 8;
    const cards = [...host.querySelectorAll('.timeline-cluster')].map(card => {
        card.style.removeProperty('--cluster-shift');
        return {card, rect:card.getBoundingClientRect(), year:Number(card.dataset.clusterId.split(':').pop())};
    }).filter(item => item.rect.right > bounds.left && item.rect.left < bounds.right).sort((a, b) => a.year - b.year);
    if (!cards.length) return;
    const gap = 8;
    cards.forEach((item, index) => {
        const natural = item.rect.left;
        const within = Math.min(Math.max(natural, left), right - item.rect.width);
        item.target = index ? Math.max(within, cards[index - 1].target + cards[index - 1].rect.width + gap) : within;
    });
    if (cards[cards.length - 1].target + cards[cards.length - 1].rect.width > right) {
        cards[cards.length - 1].target = right - cards[cards.length - 1].rect.width;
        for (let i = cards.length - 2; i >= 0; i--) {
            cards[i].target = Math.min(cards[i].target, cards[i + 1].target - cards[i].rect.width - gap);
        }
    }
    cards.forEach(item => item.card.style.setProperty('--cluster-shift', `${item.target - item.rect.left}px`));
}
function renderTimelineItems(force = false) {
    if (!timeline) return;
    const range = timeline.getWindow();
    const spanYears = (range.end - range.start) / (365.25 * 24 * 60 * 60 * 1000);
    const mobile = window.matchMedia('(max-width: 700px)').matches;
    const grouped = timelineGroupingEnabled && filteredContacts.length > 1 && spanYears > (mobile ? 8 : 18) * timelineGroupingSensitivity;
    const width = Math.max(document.getElementById('timeline-vis').clientWidth, 320);
    const clusterFootprint = mobile ? (timelinePhotoSize === 'full' ? 134 : 120) : 150;
    const targetYears = spanYears * clusterFootprint / width;
    const intervals = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500];
    const visibleYears = filteredContacts.filter(c => {
        const date = new Date(c.hasYear ? c.y : 2000, c.m - 1, c.d);
        return date >= range.start && date <= range.end;
    }).map(c => c.hasYear ? c.y : 2000);
    const maxGroups = Math.max(2, Math.floor(width / clusterFootprint));
    const firstContactYear = Math.min(...filteredContacts.map(c => c.hasYear ? c.y : 2000));
    const anchorFor = value => value >= 20 ? Math.floor(firstContactYear / 5) * 5 : 0;
    const bucketYears = grouped ? (intervals.find(value => value >= targetYears && new Set(visibleYears.map(year => Math.floor((year - anchorFor(value)) / value))).size <= maxGroups) || 500) : 0;
    const signature = grouped ? `group:${bucketYears}` : 'individual';
    if (!force && signature === timelineClusterSignature) return;
    timelineClusterSignature = signature;
    timelineClusterContacts.clear();

    let items = timelineContactItems;
    if (grouped) {
        const buckets = new Map();
        const anchor = anchorFor(bucketYears);
        filteredContacts.forEach(c => {
            const year = c.hasYear ? c.y : 2000;
            const firstYear = Math.floor((year - anchor) / bucketYears) * bucketYears + anchor;
            if (!buckets.has(firstYear)) buckets.set(firstYear, []);
            buckets.get(firstYear).push(c);
        });
        items = [...buckets].sort((a, b) => a[0] - b[0]).map(([firstYear, members]) => {
            members.sort((a, b) => (a.hasYear ? a.y : 2000) - (b.hasYear ? b.y : 2000) || a.m - b.m || a.d - b.d);
            const label = bucketYears === 1 ? `${firstYear}` : bucketYears === 10 ? `${firstYear}s` : `${firstYear}–${firstYear + bucketYears - 1}`;
            const id = `cluster:${bucketYears}:${firstYear}`;
            const middle = members[Math.floor(members.length / 2)];
            timelineClusterContacts.set(id, {label, members});
            return {
                id, start: new Date(middle.hasYear ? middle.y : 2000, middle.m - 1, middle.d),
                className: 'timeline-cluster-item', isCluster: true, label,
                count: members.length, previews: members.slice(0, timelinePhotoSize === 'full' ? 2 : 3).map(c => ({name:c.name, photo:c.photo || avatarFor(c.name)}))
            };
        });
        if (items.length) items[items.length - 1].edgeEnd = true;
    }
    timeline.setOptions({ stack: !grouped });
    timeline.setItems([...items, ...timelineNeedleItems]);
    timeline.redraw();
}
function initTimeline() {
    if(timeline) timeline.destroy();
    timeline = new vis.Timeline(document.getElementById('timeline-vis'), new vis.DataSet([]), {
        height: '100%', orientation: 'top', stack: true,
        zoomMin: 1000*60*60*24*30, zoomMax: 1000*60*60*24*365*300,
        showCurrentTime: false, verticalScroll: true, zoomKey: 'ctrlKey', margin:{item:15},
        autoResize: true,
        template: (item) => {
            if (item.type === 'background') return '';
            if (item.isCluster) {
                const faces = item.previews.map(person => `<img src="${escapeTimelineHtml(person.photo)}" data-fallback="${avatarFor(person.name)}" title="${escapeTimelineHtml(person.name)}" alt="" referrerpolicy="no-referrer" onerror="this.onerror=null; this.src=this.dataset.fallback">`).join('');
                const remaining = item.count - item.previews.length;
                return `<div class="timeline-cluster${item.edgeEnd ? ' edge-end' : ''}" role="button" tabindex="0" data-cluster-id="${item.id}" aria-label="${escapeTimelineHtml(item.label)}: ${item.count} ${item.count === 1 ? 'person' : 'people'}. Open contact list."><div class="timeline-cluster-top"><span class="timeline-cluster-years">${escapeTimelineHtml(item.label)}</span><span class="timeline-cluster-count">${item.count}</span></div><div class="timeline-cluster-faces">${faces}${remaining ? `<span class="timeline-cluster-more">+${remaining}</span>` : ''}</div></div>`;
            }
            return `<div class="contact-node"><img width="48" height="48" src="${item.photo||avatarFor(item.name)}" data-fallback="${avatarFor(item.name)}" referrerpolicy="no-referrer" onerror="this.onerror=null; this.src=this.dataset.fallback" alt=""></div>`;
        }
    });

    timeline.on('itemover', p => {
        const cluster = timelineClusterContacts.get(p.item);
        const c = cluster ? null : filteredContacts.find(x => x.id == p.item);
        if (!cluster && !c) return;
        const h = document.getElementById('hover-card');
        h.style.display = 'block'; h.style.left = p.event.clientX + 15 + 'px'; h.style.top = p.event.clientY + 15 + 'px';
        document.getElementById('hc-name').textContent = cluster ? `${cluster.label} · ${cluster.members.length} people` : c.name;
        document.getElementById('hc-date').textContent = cluster ? `${cluster.members.slice(0, 3).map(person => person.name).join(', ')}${cluster.members.length > 3 ? ` +${cluster.members.length - 3} more` : ''}` : `${MONTHS[c.m-1]} ${c.d}, ${c.hasYear ? c.y : ''}`;
    });
    timeline.on('itemout', () => document.getElementById('hover-card').style.display='none');
    timeline.on('select', p => {
        if (!p.items.length) return;
        const cluster = timelineClusterContacts.get(p.items[0]);
        if (cluster) showListModal(cluster.label, 'Birth years', cluster.members);
        else { const c = filteredContacts.find(x => x.id == p.items[0]); if (c) showModal(c); }
        timeline.setSelection([], {fireEvent:false});
    });
    document.getElementById('timeline-vis').addEventListener('keydown', event => {
        const cluster = event.target.closest('.timeline-cluster');
        if (!cluster || (event.key !== 'Enter' && event.key !== ' ')) return;
        event.preventDefault();
        const data = timelineClusterContacts.get(cluster.dataset.clusterId);
        if (data) showListModal(data.label, 'Birth years', data.members);
    });
    timeline.on('rangechange', () => updateScrubberFromTimeline());
    timeline.on('rangechanged', () => {
        updateScrubberFromTimeline();
        updateTimelineAvatarSize();
        renderTimelineItems();
        scheduleRepositionAll();
        renderTimelineRoster();
    });
}

function scheduleRepositionAll() {
    if (repositionTimer) clearTimeout(repositionTimer);
    repositionTimer = setTimeout(() => {
        repositionTimer = null;
        repositionAllTimelineItems();
        layoutTimelineClusters();
    }, 16);
}

let layoutTimelineTimer = null;
let repositionTimer = null;
let fitAllRequested = false;
function updateTimelineAvatarSize() {
    if (!timeline) return;
    const range = timeline.getWindow();
    const spanYears = (range.end - range.start) / (365.25 * 24 * 60 * 60 * 1000);
    const mobile = window.matchMedia('(max-width: 700px)').matches;
    const view = document.getElementById('timeline-view');
    const fullSize = timelinePhotoSize === 'full';
    view.classList.toggle('timeline-full-size', fullSize);
    const compact = !fullSize && spanYears > (mobile ? 18 : 36);
    const medium = !fullSize && !compact && spanYears > (mobile ? 8 : 18);
    if (view.classList.contains('timeline-fit-all') === compact && view.classList.contains('timeline-zoomed-out') === medium) return;
    view.classList.toggle('timeline-fit-all', compact);
    view.classList.toggle('timeline-zoomed-out', medium);
    timeline.setOptions({ margin: { item: compact ? 9 : medium ? 12 : 15 } });
    timeline.redraw();
}
function repositionAllTimelineItems() {
    if (!timeline?.itemSet?.items) return;
    Object.values(timeline.itemSet.items).forEach(item => {
        if (!item.displayed || !item.dom?.box) return;
        if (typeof item.repositionX === 'function') item.repositionX();
        if (typeof item.repositionY === 'function') item.repositionY();
    });
}

function layoutTimeline(fit = false, attempt = 0) {
    if (!timeline) return;
    const el = document.getElementById('timeline-vis');
    if (!el || el.offsetWidth === 0 || el.offsetHeight === 0) {
        if (document.getElementById('timeline-view').classList.contains('active') && attempt < 15) {
            setTimeout(() => layoutTimeline(fit, attempt + 1), 100);
        }
        return;
    }
    if (fit && !fitAllRequested) { focusTimelineOnContacts(); timelineViewInitialized = true; }
    timeline.redraw();
    const itemObjs = timeline.itemSet?.items ? Object.values(timeline.itemSet.items) : [];
    if (itemObjs.length === 0) {
        drawScrubber();
        return;
    }
    const ready = itemObjs.some(item => item.displayed);
    if (!ready && attempt < 15) {
        setTimeout(() => layoutTimeline(fit, attempt + 1), 100);
        return;
    }
    if (!ready) return;
    repositionAllTimelineItems();
    layoutTimelineClusters();
    requestAnimationFrame(() => { repositionAllTimelineItems(); layoutTimelineClusters(); });
    drawScrubber();
    renderTimelineRoster();
}

function scheduleLayoutTimeline(fit = false) {
    if (layoutTimelineTimer) clearTimeout(layoutTimelineTimer);
    layoutTimelineTimer = setTimeout(() => {
        layoutTimelineTimer = null;
        layoutTimeline(fit);
    }, 250);
}

function focusTimelineOnContacts() {
    if (!timeline || !filteredContacts.length) return;
    const years = filteredContacts.map(c => c.hasYear ? c.y : 2000).sort((a, b) => a - b);
    const middle = years[Math.floor(years.length / 2)];
    const span = window.matchMedia('(max-width: 700px)').matches ? 8 : 12;
    timeline.setWindow(new Date(middle - Math.floor(span / 2), 0, 1), new Date(middle + Math.ceil(span / 2), 0, 1), {animation: false});
}

function fitAllTimeline() {
    if (!timeline || !filteredContacts.length) return;
    if (layoutTimelineTimer) clearTimeout(layoutTimelineTimer);
    layoutTimelineTimer = null;
    fitAllRequested = true;
    timelineViewInitialized = true;
    let first = Infinity;
    let last = -Infinity;
    filteredContacts.forEach(c => {
        const date = new Date(c.hasYear ? c.y : 2000, c.m - 1, c.d).getTime();
        first = Math.min(first, date);
        last = Math.max(last, date);
    });
    const year = 365.25 * 24 * 60 * 60 * 1000;
    const width = document.getElementById('timeline-vis').clientWidth;
    // Leave room for a full-size photo at each edge without reserving a fixed share of wide screens.
    const paddingRatio = timelineGroupingEnabled ? 0.06 : 32 / Math.max(width - 64, 64);
    const padding = Math.max((last - first) * paddingRatio, year / 2);
    timeline.setWindow(new Date(first - padding), new Date(last + padding), { animation: false });
    updateTimelineAvatarSize();
    renderTimelineItems();
    timeline.redraw();
}

function updateTimelineData() {
    if (!timeline) return;
    timelineViewInitialized = false;
    fitAllRequested = false;
    document.getElementById('timeline-view').classList.remove('timeline-fit-all');
    document.getElementById('timeline-view').classList.remove('timeline-zoomed-out');
    timeline.setOptions({ margin: { item: 15 } });
    timelineContactItems = filteredContacts.map(c => ({
        id: c.id,
        start: `${c.hasYear?c.y:2000}-${String(c.m).padStart(2,'0')}-${String(c.d).padStart(2,'0')}`,
        name: c.name, photo: c.photo
    }));

    // Add background needle for the current date (Month/Day) in each year
    timelineNeedleItems = [];
    const years = allContacts.filter(c => c.hasYear).map(c => c.y);
    if (years.length > 0) {
        const minY = Math.min(...years);
        const maxY = Math.max(...years);
        const today = new Date();
        const tm = today.getMonth() + 1;
        const td = today.getDate();
        const mStr = String(tm).padStart(2, '0');
        const dStr = String(td).padStart(2, '0');

        for (let y = minY; y <= maxY; y++) {
            timelineNeedleItems.push({
                id: `today-needle-${y}`,
                start: `${y}-${mStr}-${dStr} 00:00:00`,
                end: `${y}-${mStr}-${dStr} 23:59:59`,
                type: 'background',
                className: 'timeline-today-needle-bg'
            });
        }
    }

    renderTimelineItems(true);
    scheduleLayoutTimeline(timelineContactItems.length > 0);
    renderTimelineRoster();
}

function renderTimelineRoster() {
    const list = document.getElementById('timeline-roster-list');
    if (!timeline || !list) return;
    const {start, end} = timeline.getWindow();
    document.getElementById('timeline-window-label').textContent = `${start.getFullYear()}–${end.getFullYear()}`;
    list.replaceChildren();
    const visible = filteredContacts.filter(c => {
        const date = new Date(c.hasYear ? c.y : 2000, c.m - 1, c.d);
        return date >= start && date <= end;
    }).sort((a, b) => (a.hasYear ? a.y : 2000) - (b.hasYear ? b.y : 2000) || a.m - b.m || a.d - b.d);
    if (!visible.length) {
        const empty = document.createElement('div');
        empty.className = 'timeline-roster-empty';
        empty.textContent = 'No contacts in this part of the timeline. Drag to another year.';
        list.appendChild(empty);
        return;
    }
    visible.forEach(c => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'timeline-person';
        button.onclick = () => showModal(c);
        const img = document.createElement('img');
        img.src = c.photo || avatarFor(c.name);
        img.loading = 'lazy';
        img.alt = '';
        img.referrerPolicy = 'no-referrer';
        img.onerror = () => { img.onerror = null; img.src = avatarFor(c.name); };
        const info = document.createElement('span');
        const name = document.createElement('strong');
        name.textContent = c.name;
        const date = document.createElement('small');
        date.textContent = `${MONTHS[c.m-1]} ${c.d}${c.hasYear ? `, ${c.y}` : ''}`;
        info.append(name, date);
        button.append(img, info);
        list.appendChild(button);
    });
}

// --- Scrubber ---
function drawScrubber() {
    if (!timeline || compactScreen.matches) return;
    const cvs = document.getElementById('scrubber-canvas'); if(!cvs) return;
    const rect = document.getElementById('scrubber-container').getBoundingClientRect();
    if(rect.width === 0) return;

    const ctx = cvs.getContext('2d');
    const dpr = window.devicePixelRatio||1;
    cvs.width = rect.width * dpr;
    cvs.height = rect.height * dpr;
    ctx.scale(dpr,dpr);
    ctx.clearRect(0,0,rect.width,rect.height);

    const isDark = document.body.classList.contains('dark');

    const hasFilterMatches = filteredContacts.filter(c => c.hasYear).length > 0;
    const targetContacts = hasFilterMatches ? filteredContacts : allContacts;
    const years = targetContacts.filter(c => c.hasYear).map(c => c.y);

    if (!years.length) {
        document.getElementById('scrubber-needle').style.display = 'none';
        document.getElementById('lbl-start').innerText = '';
        document.getElementById('lbl-end').innerText = '';
        return;
    } else {
        document.getElementById('scrubber-needle').style.display = (hasFilterMatches && filteredContacts.length > 0) ? 'block' : 'none';
    }

    const minY = Math.min(...years), maxY = Math.max(...years);
    const range = (maxY-minY)||1;
    const drawW = rect.width - (SC_PAD*2);

    document.getElementById('lbl-start').innerText=minY;
    document.getElementById('lbl-end').innerText=maxY;

    const monthYearCounts = {};
    targetContacts.forEach(c => {
        if(c.hasYear && c.m >= 1 && c.m <= 12) {
            const key = `${c.y}-${c.m}`;
            monthYearCounts[key] = (monthYearCounts[key] || 0) + 1;
        }
    });
    const maxC = Math.max(...Object.values(monthYearCounts), 1);

    const totalMonths = (maxY - minY + 1) * 12;
    const monthWidth = drawW / totalMonths;
    const minBarWidth = 2;
    const actualBarWidth = Math.max(monthWidth * 0.95, minBarWidth);

    ctx.fillStyle = isDark ? '#9dd4b5' : '#276c58';
    ctx.textAlign = "center";
    ctx.font = "9px Outfit, Inter, sans-serif";

    // Calculate smart label interval based on available space
    const yearWidth = monthWidth * 12; // pixels per year
    const minLabelSpace = 50; // minimum px between year labels
    let yearInterval = 1;
    if (yearWidth < minLabelSpace) {
        // Figure out how many years to skip: pick a clean interval
        const needed = Math.ceil(minLabelSpace / yearWidth);
        const cleanIntervals = [1, 2, 5, 10, 20, 25, 50, 100];
        yearInterval = cleanIntervals.find(i => i >= needed) || needed;
    }
    // Whether to show mid-year (Jul) labels — only when a single year has plenty of room
    const showMidYear = monthWidth >= 20;

    let monthIndex = 0;
    for(let y = minY; y <= maxY; y++) {
        for(let m = 1; m <= 12; m++) {
            const key = `${y}-${m}`;
            const count = monthYearCounts[key] || 0;
            const x = SC_PAD + (monthIndex * monthWidth) + (monthWidth / 2);

            if(count > 0 || monthWidth >= minBarWidth) {
                const h = (count / maxC) * (rect.height * 0.5);
                ctx.globalAlpha = count > 0 ? 0.8 : 0.08;
                ctx.fillRect(Math.floor(x - actualBarWidth/2), (rect.height-20)-Math.max(h,2), actualBarWidth, Math.max(h,2));
                ctx.globalAlpha = 1;
            }

            // Year labels — only at Jan, spaced by yearInterval
            const showYearLabel = m === 1 && ((y - minY) % yearInterval === 0);
            // Mid-year labels — only when there's enough room
            const showMonthLabel = showMidYear && m === 7;

            if(showYearLabel || showMonthLabel) {
                ctx.fillStyle = isDark ? '#c3cec3' : '#5e6b63';
                const label = m === 1 ? `${y}` : MONTHS[m-1];
                ctx.fillText(label, x, rect.height - 6);
                ctx.fillStyle = isDark ? '#9dd4b5' : '#276c58';
            }

            monthIndex++;
        }
    }

    cvs.dataset.min=minY;
    cvs.dataset.max=maxY;
    cvs.dataset.totalMonths=totalMonths;
}

new ResizeObserver(() => drawScrubber()).observe(document.getElementById('scrubber-container'));
new ResizeObserver(() => { if (timeline && !compactScreen.matches) { updateTimelineAvatarSize(); renderTimelineItems(); scheduleLayoutTimeline(!timelineViewInitialized); } }).observe(document.getElementById('timeline-wrapper'));
new ResizeObserver(() => {
    if(document.getElementById('calendar-view').classList.contains('active')) {
        renderCalendar();
    }
}).observe(document.getElementById('calendar-grid'));

const sCon=document.getElementById('scrubber-container'), sN=document.getElementById('scrubber-needle'), sD=document.getElementById('scrubber-date');
let sDrag=false;

let updatingFromTimeline = false;
function updateScrubberFromTimeline() {
    if(!timeline || sDrag || updatingFromTimeline) return;
    updatingFromTimeline = true;
    const cvs = document.getElementById('scrubber-canvas');
    if(!cvs) { updatingFromTimeline = false; return; }

    const min=+cvs.dataset.min;
    const max=+cvs.dataset.max;
    const totalMonths=+cvs.dataset.totalMonths;
    if(!min || !totalMonths) { updatingFromTimeline = false; return; }

    const range = timeline.getWindow();
    if(!range || !range.start || !range.end) { updatingFromTimeline = false; return; }

    const diffMs = range.end.getTime() - range.start.getTime();
    const visContainer = document.getElementById('timeline-vis');
    if (visContainer) {
        if (diffMs > 1.2 * 365 * 24 * 60 * 60 * 1000) {
            visContainer.classList.add('timeline-hide-needles');
        } else {
            visContainer.classList.remove('timeline-hide-needles');
        }
    }

    const centerDate = new Date((range.start.getTime() + range.end.getTime()) / 2);
    const centerYear = centerDate.getFullYear();
    const centerMonth = centerDate.getMonth() + 1;

    const monthsFromStart = ((centerYear - min) * 12) + (centerMonth - 1);
    const r = sCon.getBoundingClientRect();
    const drawW = r.width - (SC_PAD*2);
    const pct = monthsFromStart / totalMonths;
    const px = SC_PAD + (pct * drawW);

    sN.style.left = px + 'px';
    sD.style.left = px + 'px';
    sD.innerText = `${MONTHS[centerMonth - 1]} ${centerYear}`;
    updatingFromTimeline = false;
}

function moveScrubber(cx) {
    const r=sCon.getBoundingClientRect();
    const min=+document.getElementById('scrubber-canvas').dataset.min;
    const max=+document.getElementById('scrubber-canvas').dataset.max;
    const totalMonths=+document.getElementById('scrubber-canvas').dataset.totalMonths;
    if(!min || !totalMonths) return;
    let px = Math.max(SC_PAD, Math.min(cx-r.left, r.width-SC_PAD));
    sN.style.left=px+'px'; sD.style.left=px+'px';

    const drawW = r.width - (SC_PAD*2);
    const pct = (px - SC_PAD) / drawW;
    const monthIndex = Math.floor(pct * totalMonths);

    const yearsFromStart = Math.floor(monthIndex / 12);
    const monthInYear = (monthIndex % 12);
    const year = min + yearsFromStart;
    const month = monthInYear;

    const monthName = MONTHS[month];
    sD.innerText = `${monthName} ${year}`;

    if(timeline) timeline.moveTo(new Date(year, month, 15), {animation:false});
}
sCon.onmousedown=e=>{sDrag=true;moveScrubber(e.clientX)};
document.onmousemove=e=>{if(sDrag){e.preventDefault();moveScrubber(e.clientX)}};
document.onmouseup=()=>{sDrag=false;};
