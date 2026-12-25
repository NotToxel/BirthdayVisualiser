// --- Same Birthday ---
function renderSame() {
    const g = document.getElementById('same-grid');
    if (!g) return;
    g.replaceChildren();
    const contacts = filteredContacts || [];
    const grp = {};
    contacts.forEach(c => {
        if (c && c.m && c.d && c.m >= 1 && c.m <= 12 && c.d >= 1 && c.d <= 31) {
            const k = `${String(c.m).padStart(2,'0')}-${String(c.d).padStart(2,'0')}`;
            if (!grp[k]) grp[k] = [];
            grp[k].push(c);
        }
    });

    const keys = Object.keys(grp).filter(k => grp[k].length > 1).sort((a, b) => {
        const [ma, da] = a.split('-').map(Number);
        const [mb, db] = b.split('-').map(Number);
        return ma !== mb ? ma - mb : da - db;
    });

    document.getElementById('same-view-count').textContent = `${keys.length} shared ${keys.length === 1 ? 'date' : 'dates'}`;
    if (!keys.length) {
        const empty = document.createElement('div');
        empty.className = 'view-empty';
        empty.textContent = contacts.length ? 'No birthdays are shared within the current filters.' : 'No contacts match the current filters.';
        g.appendChild(empty);
        return;
    }

    keys.forEach(k => {
        const [m, d] = k.split('-').map(Number);
        const card = document.createElement('section');
        card.className = 'same-card';
        const header = document.createElement('div');
        header.className = 'same-header';
        const date = document.createElement('span');
        date.className = 'same-date';
        date.textContent = `${MONTHS[m-1]} ${d}`;
        const count = document.createElement('span');
        count.className = 'same-people';
        count.textContent = `${grp[k].length} people`;
        header.append(date, count);
        card.appendChild(header);
        grp[k].sort((a, b) => a.name.localeCompare(b.name)).forEach(c => {
            const row = document.createElement('button');
            row.type = 'button';
            row.className = 'same-row';
            row.onclick = () => showModal(c);
            const img = document.createElement('img');
            img.src = c.photo || avatarFor(c.name);
            img.loading = 'lazy';
            img.alt = '';
            img.referrerPolicy = 'no-referrer';
            img.onerror = () => { img.onerror = null; img.src = avatarFor(c.name); };
            const copy = document.createElement('span');
            copy.className = 'same-row-copy';
            const name = document.createElement('span');
            name.className = 'same-row-name';
            name.textContent = c.name;
            copy.appendChild(name);
            if (c.hasYear) {
                const year = document.createElement('span');
                year.className = 'same-row-year';
                year.textContent = `· born ${c.y}`;
                copy.appendChild(year);
            }
            const arrow = document.createElement('i');
            arrow.className = 'fa-solid fa-arrow-right';
            arrow.setAttribute('aria-hidden', 'true');
            row.append(img, copy, arrow);
            card.appendChild(row);
        });
        g.appendChild(card);
    });
}
window.showModalById = (id) => {
    const c = allContacts.find(x => x.id === id);
    if(c) showModal(c);
};
function renderMissing() {
    const grid = document.getElementById('missing-grid');
    grid.replaceChildren();
    const visible = [...missingContacts, ...yearlessContacts]
        .filter(c => missingActiveTags.size === 0 || c.tags.some(t => missingActiveTags.has(t)))
        .sort((a, b) => a.name.localeCompare(b.name));
    const noDate = visible.filter(c => missingContacts.includes(c)).length;
    document.getElementById('missing-view-count').textContent = `${visible.length} ${visible.length === 1 ? 'contact' : 'contacts'}`;
    document.getElementById('missing-no-date-count').textContent = noDate;
    document.getElementById('missing-no-year-count').textContent = visible.length - noDate;
    if (!visible.length) {
        const empty = document.createElement('div');
        empty.className = 'view-empty';
        empty.textContent = 'No missing birthday details match this tag filter.';
        grid.appendChild(empty);
        return;
    }
    visible.forEach(c => {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'missing-card';
        row.onclick = () => showModal(c);
        const img = document.createElement('img');
        img.src = c.photo || avatarFor(c.name);
        img.loading = 'lazy';
        img.alt = '';
        img.referrerPolicy = 'no-referrer';
        img.onerror = () => { img.onerror = null; img.src = avatarFor(c.name); };
        const info = document.createElement('span');
        info.className = 'missing-info';
        const name = document.createElement('span');
        name.className = 'missing-name';
        name.textContent = c.name;
        const badge = document.createElement('span');
        badge.className = `badge ${missingContacts.includes(c) ? 'badge-red' : 'badge-yellow'}`;
        badge.textContent = missingContacts.includes(c) ? 'No date' : 'No year';
        info.append(name, badge);
        const arrow = document.createElement('i');
        arrow.className = 'fa-solid fa-arrow-right';
        arrow.setAttribute('aria-hidden', 'true');
        row.append(img, info, arrow);
        grid.appendChild(row);
    });
}
function renderUpcoming() {
    const feed = document.getElementById('upcoming-feed');
    if (!feed) return;
    feed.innerHTML = '';

    const contacts = [...filteredContacts];
    document.getElementById('upcoming-view-count').textContent = `${contacts.length} ${contacts.length === 1 ? 'birthday' : 'birthdays'}`;
    if (contacts.length === 0) {
        feed.innerHTML = '<div style="color:var(--text-muted); padding:3rem; text-align:center; background:var(--surface); border-radius:var(--radius-lg); border:1px solid var(--border);">No upcoming birthdays match the current filters.</div>';

        document.getElementById('up-kpi-busy-day').innerText = '--';
        document.getElementById('up-kpi-busy-count').innerText = '--';
        document.getElementById('up-kpi-busy-week').innerText = '--';
        document.getElementById('up-kpi-busy-week-count').innerText = '--';
        document.getElementById('up-kpi-week-count').innerText = '0';
        document.getElementById('up-kpi-month-count').innerText = '0';
        return;
    }

    contacts.forEach(c => {
        c._daysUntil = daysUntilBirthday(c.m, c.d);
    });

    contacts.sort((a, b) => a._daysUntil - b._daysUntil);

    const buckets = {
        today: { title: "Today", items: [], color: "var(--accent)" },
        thisWeek: { title: "This Week", items: [], color: "var(--primary)" },
        thisMonth: { title: "This Month", items: [], color: "#10b981" },
        nextMonth: { title: "Next Month", items: [], color: "#f59e0b" },
        later: { title: "Later", items: [], color: "var(--text-muted)" }
    };

    contacts.forEach(c => {
        if (c._daysUntil === 0) {
            buckets.today.items.push(c);
        } else if (c._daysUntil <= 7) {
            buckets.thisWeek.items.push(c);
        } else if (c._daysUntil <= 30) {
            buckets.thisMonth.items.push(c);
        } else if (c._daysUntil <= 60) {
            buckets.nextMonth.items.push(c);
        } else {
            buckets.later.items.push(c);
        }
    });

    Object.values(buckets).forEach(bucket => {
        if (bucket.items.length === 0) return;

        const sec = document.createElement('div');
        sec.className = 'upcoming-section';

        const header = document.createElement('div');
        header.className = 'upcoming-sec-header';
        header.style.borderColor = bucket.color;
        header.style.color = bucket.color;
        header.innerHTML = `<span>${bucket.title}</span><span class="sec-count">${bucket.items.length} ${bucket.items.length === 1 ? 'birthday' : 'birthdays'}</span>`;

        sec.appendChild(header);

        bucket.items.forEach(c => {
            const card = document.createElement('button');
            card.type = 'button';
            card.className = 'upcoming-card';
            card.onclick = () => showModal(c);

            let ageInfo = "";
            if (c.hasYear) {
                const today = new Date();
                const currentYear = today.getFullYear();
                let bdayYear = currentYear;
                let bdayDate = new Date(currentYear, c.m - 1, c.d);
                bdayDate.setHours(0,0,0,0);
                today.setHours(0,0,0,0);
                if (bdayDate < today) {
                    bdayYear = currentYear + 1;
                }
                const targetAge = bdayYear - c.y;
                ageInfo = ` • Turning ${targetAge}`;
            }

            const countdownText = c._daysUntil === 0 ? "Today!" : c._daysUntil === 1 ? "Tomorrow" : `${c._daysUntil} days`;

            let badgeStyle = "font-size: 0.75rem; padding: 4px 10px; border-radius: 20px; font-weight: 600;";
            if (c._daysUntil === 0) {
                badgeStyle += "background: rgba(239, 68, 68, 0.15); color: #ef4444;";
            } else if (c._daysUntil === 1) {
                badgeStyle += "background: rgba(249, 115, 22, 0.15); color: #f97316;";
            } else if (c._daysUntil <= 3) {
                badgeStyle += "background: rgba(245, 158, 11, 0.15); color: #f59e0b;";
            } else if (c._daysUntil <= 7) {
                badgeStyle += "background: rgba(132, 204, 22, 0.15); color: #84cc16;";
            } else if (c._daysUntil <= 30) {
                badgeStyle += "background: rgba(16, 185, 129, 0.15); color: #10b981;";
            } else if (c._daysUntil <= 60) {
                badgeStyle += "background: rgba(59, 130, 246, 0.15); color: #3b82f6;";
            } else {
                badgeStyle += "background: var(--surface-2); color: var(--text-muted);";
            }

            card.innerHTML = `
                <div class="upcoming-left">
                    <img class="upcoming-avatar" src="${c.photo || avatarFor(c.name)}" data-fallback="${avatarFor(c.name)}" loading="lazy" referrerpolicy="no-referrer" alt="" onerror="this.onerror=null; this.src=this.dataset.fallback">
                    <div class="upcoming-info">
                        <span class="upcoming-name">${escapeTimelineHtml(c.name)}</span>
                        <span class="upcoming-date">${MONTHS[c.m - 1]} ${c.d}${ageInfo}</span>
                    </div>
                </div>
                <div class="upcoming-right">
                    <span style="${badgeStyle}">${c._daysUntil === 0 ? '🎂 ' : ''}${countdownText}</span>
                </div>
            `;
            sec.appendChild(card);
        });

        feed.appendChild(sec);
    });

    const next7Count = contacts.filter(c => c._daysUntil <= 7).length;
    const next30Count = contacts.filter(c => c._daysUntil <= 30).length;
    document.getElementById('up-kpi-week-count').innerText = next7Count;
    document.getElementById('up-kpi-month-count').innerText = next30Count;

    const bdayCounts = {};
    contacts.forEach(c => {
        const key = `${c.m}-${c.d}`;
        bdayCounts[key] = (bdayCounts[key] || 0) + 1;
    });
    let maxCount = 0;
    let busiestDayKey = '';
    Object.entries(bdayCounts).forEach(([key, count]) => {
        if (count > maxCount) {
            maxCount = count;
            busiestDayKey = key;
        }
    });

    if (maxCount > 0 && busiestDayKey) {
        const [m, d] = busiestDayKey.split('-').map(Number);
        const matching = contacts.find(c => c.m === m && c.d === d);
        const nextDate = new Date();
        nextDate.setDate(nextDate.getDate() + matching._daysUntil);
        document.getElementById('up-kpi-busy-day').innerText = `${MONTHS[m - 1]} ${d}${nextDate.getFullYear() !== new Date().getFullYear() ? `, ${nextDate.getFullYear()}` : ''}`;
        document.getElementById('up-kpi-busy-count').innerText = `${maxCount} ${maxCount === 1 ? 'person' : 'people'}`;
    } else {
        document.getElementById('up-kpi-busy-day').innerText = '--';
        document.getElementById('up-kpi-busy-count').innerText = '--';
    }

    // Calculate Next Busiest Week (rolling 7-day window)
    const dailyCounts = Array(367).fill(0);
    contacts.forEach(c => { if (c._daysUntil >= 0 && c._daysUntil < dailyCounts.length) dailyCounts[c._daysUntil]++; });
    let maxWeekCount = dailyCounts.slice(0, 7).reduce((sum, count) => sum + count, 0);
    let busiestWeekStart = 0;
    let rollingCount = maxWeekCount;
    for (let d = 1; d <= 360; d++) {
        rollingCount += dailyCounts[d + 6] - dailyCounts[d - 1];
        if (rollingCount > maxWeekCount) {
            maxWeekCount = rollingCount;
            busiestWeekStart = d;
        }
    }

    if (maxWeekCount > 0) {
        const startBday = new Date();
        startBday.setDate(startBday.getDate() + busiestWeekStart);
        const endBday = new Date();
        endBday.setDate(endBday.getDate() + busiestWeekStart + 6);

        const yearSuffix = endBday.getFullYear() !== new Date().getFullYear() ? `, ${endBday.getFullYear()}` : '';
        const startStr = `${MONTHS[startBday.getMonth()]} ${startBday.getDate()}`;
        const endStr = `${MONTHS[endBday.getMonth()]} ${endBday.getDate()}${yearSuffix}`;
        document.getElementById('up-kpi-busy-week').innerText = `${startStr} - ${endStr}`;
        document.getElementById('up-kpi-busy-week-count').innerText = `${maxWeekCount} ${maxWeekCount === 1 ? 'birthday' : 'birthdays'}`;
    } else {
        document.getElementById('up-kpi-busy-week').innerText = '--';
        document.getElementById('up-kpi-busy-week-count').innerText = '--';
    }
}
