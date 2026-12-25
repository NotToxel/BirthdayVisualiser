function closeFilterMenus() {
    document.querySelectorAll('.filter-menu').forEach(menu => menu.classList.remove('open'));
    document.querySelectorAll('.filter-btn[aria-expanded]').forEach(button => button.setAttribute('aria-expanded', 'false'));
}
function toggleDropdown(id) {
    const dropdown = document.getElementById(id);
    const button = dropdown.querySelector('.filter-btn');
    const menu = dropdown.querySelector('.filter-menu');
    const opening = button.getAttribute('aria-expanded') !== 'true';
    closeFilterMenus();
    if (!opening) return;
    button.setAttribute('aria-expanded', 'true');
    menu.classList.add('open');
}

// --- Filters ---
function buildFilters(tags) {
    const l = document.getElementById('tag-list'); l.innerHTML='';
    tags.forEach(t=>{
        const d=document.createElement('label'); d.className='check-item';
        const badgeStyle = getTagBadgeStyle(t);
        d.innerHTML=`<div style="display:flex;align-items:center;gap:8px"><input type="checkbox"><span class="tag" style="${badgeStyle} padding: 2px 8px; border-radius: 4px; font-size: 0.75rem; font-weight: 600;">${escapeTimelineHtml(t)}</span></div><small></small>`;
        d.querySelector('input').checked = activeTags.has(t);
        d.querySelector('input').onchange=e=>{ if(e.target.checked)activeTags.add(t); else activeTags.delete(t); applyFilters(); updateBadges(); };
        l.appendChild(d);
    });

    const ml = document.getElementById('missing-tag-list'); ml.innerHTML='';
    tags.forEach(t=>{
        const c = [...missingContacts, ...yearlessContacts].filter(co=>co.tags.includes(t)).length;
        const d=document.createElement('label'); d.className=`check-item ${c===0?'disabled':''}`;
        const badgeStyle = getTagBadgeStyle(t);
        d.innerHTML=`<div style="display:flex;align-items:center;gap:8px"><input type="checkbox" ${c===0?'disabled':''}><span class="tag" style="${badgeStyle} padding: 2px 8px; border-radius: 4px; font-size: 0.75rem; font-weight: 600; opacity: ${c===0?0.5:1}">${escapeTimelineHtml(t)}</span></div><small>(${c})</small>`;
        d.querySelector('input').checked = missingActiveTags.has(t);
        d.querySelector('input').onchange=e=>{
            if(e.target.checked)missingActiveTags.add(t); else missingActiveTags.delete(t);
            renderMissing(); updateMissingBadges();
        };
        ml.appendChild(d);
    });

    const mg = document.getElementById('month-grid'); mg.innerHTML='';
    MONTHS.forEach((m,i)=>{
        const d=document.createElement('button'); d.type='button'; d.className='month-tog';
        d.id = `btn-month-${i+1}`;
        d.innerHTML=`${m}<small style="display:block;font-size:0.6875rem;margin-top:1px;" id="cnt-m-${i}"></small>`;
        d.onclick=()=>{
            if(d.classList.contains('disabled')) return;
            d.classList.toggle('selected'); const x=i+1;
            d.setAttribute('aria-pressed', String(d.classList.contains('selected')));
            if(activeMonths.has(x))activeMonths.delete(x);else activeMonths.add(x);
            applyFilters(); updateBadges();
        };
        d.classList.toggle('selected', activeMonths.has(i + 1));
        d.setAttribute('aria-pressed', String(activeMonths.has(i + 1)));
        mg.appendChild(d);
    });
}

function updateFilterCounts() {
    const tagFiltered = allContacts.filter(c => activeTags.size === 0 || c.tags.some(t => activeTags.has(t)));
    MONTHS.forEach((m, i) => {
        const count = tagFiltered.filter(c => c.m === i + 1).length;
        const btn = document.getElementById(`btn-month-${i+1}`);
        btn.querySelector('small').textContent = count;
        btn.disabled = count === 0;
        btn.classList.toggle('disabled', count === 0);
        if(count === 0 && activeMonths.has(i+1)) { activeMonths.delete(i+1); btn.classList.remove('selected'); btn.setAttribute('aria-pressed', 'false'); }
    });

    const counts = new Map();
    for (const contact of allContacts) {
        if (activeMonths.size && !activeMonths.has(contact.m)) continue;
        for (const tag of contact.tags) counts.set(tag, (counts.get(tag) || 0) + 1);
    }
    document.querySelectorAll('#tag-list .check-item').forEach(el => {
        const t = el.querySelector('span').textContent;
        const c = counts.get(t) || 0;
        el.querySelector('small').textContent = `(${c})`;
        el.classList.toggle('disabled', c === 0);
        el.querySelector('input').disabled = c === 0;
    });
}

function updateBadges() {
    const c=document.getElementById('active-badges'); c.innerHTML='';
    activeTags.forEach(t => {
        const chip = document.createElement('button');
        chip.className = 'filter-chip tag-chip';
        chip.style = getTagBadgeStyle(t) + " border-radius: 20px; font-weight: 600;";
        chip.innerHTML = `<i class="fa-solid fa-tag" style="font-size:0.6875rem;opacity:0.8;"></i> <span>${escapeTimelineHtml(t)}</span> <i class="fa-solid fa-xmark" style="margin-left: 4px; opacity: 0.6;"></i>`;
        chip.onclick = () => removeTag(t);
        c.appendChild(chip);
    });
    activeMonths.forEach(m => {
        const chip = document.createElement('button');
        chip.className = 'filter-chip month-chip';
        chip.innerHTML = `<i class="fa-solid fa-calendar-days" style="font-size:0.6875rem;opacity:0.8;"></i> <span>${MONTHS[m-1]}</span> <i class="fa-solid fa-xmark" style="margin-left: 4px; opacity: 0.6;"></i>`;
        chip.onclick = () => removeMonth(m);
        c.appendChild(chip);
    });

    if (activeTags.size > 0 || activeMonths.size > 0) {
        const clearBtn = document.createElement('button');
        clearBtn.className = 'btn-clear-filters';
        clearBtn.innerHTML = `<i class="fa-solid fa-trash-can"></i> Clear All`;
        clearBtn.onclick = () => {
            clearTags();
            clearMonths();
        };
        c.appendChild(clearBtn);
    }
}
function updateMissingBadges() {
    const c=document.getElementById('missing-active-badges'); if(!c) return;
    c.innerHTML='';
    missingActiveTags.forEach(t => {
        const chip = document.createElement('button');
        chip.className = 'filter-chip';
        chip.style = getTagBadgeStyle(t) + " border-radius: 20px; font-weight: 600; display: inline-flex; align-items: center; gap: 4px; margin-right: 6px; cursor: pointer;";
        chip.innerHTML = `${escapeTimelineHtml(t)} <i class="fa-solid fa-xmark" style="opacity: 0.6;"></i>`;
        chip.onclick = () => removeMissingTag(t);
        c.appendChild(chip);
    });
}
function removeTag(t){ activeTags.delete(t); applyFilters(); updateBadges(); document.querySelectorAll('#tag-list input').forEach(i=>{if(i.nextElementSibling.textContent==t)i.checked=false}); }
function removeMonth(m){ activeMonths.delete(m); applyFilters(); updateBadges(); const button=document.getElementById(`btn-month-${m}`); button.classList.remove('selected'); button.setAttribute('aria-pressed', 'false'); }
function removeMissingTag(t){ missingActiveTags.delete(t); renderMissing(); updateMissingBadges(); document.querySelectorAll('#missing-tag-list input').forEach(i=>{if(i.nextElementSibling.textContent==t)i.checked=false}); }
function clearMonths(){ activeMonths.clear(); document.querySelectorAll('.month-tog').forEach(e=>{e.classList.remove('selected');e.setAttribute('aria-pressed','false')}); applyFilters(); updateBadges(); }
function clearTags(){ activeTags.clear(); document.querySelectorAll('#tag-list input').forEach(i=>i.checked=false); applyFilters(); updateBadges(); }

function clearSearch() {
    clearTimeout(searchTimer);
    const inp = document.getElementById('name-search');
    if (inp) inp.value = '';
    const clearBtn = document.getElementById('search-clear');
    if (clearBtn) clearBtn.style.display = 'none';
    applyFilters();
}

function applyFilters() {
    const s=document.getElementById('name-search').value.toLowerCase();
    filteredContacts = allContacts.filter(c => {
        if(activeTags.size && !c.tags.some(t=>activeTags.has(t))) return false;
        if(activeMonths.size && !activeMonths.has(c.m)) return false;
        if(s && !c.name.toLowerCase().includes(s)) return false;
        return true;
    });
    document.getElementById('count-display').textContent = filteredContacts.length;
    document.getElementById('stats-view-count').textContent = `${filteredContacts.length} ${filteredContacts.length === 1 ? 'person' : 'people'}`;
    document.getElementById('cloud-view-count').textContent = `${filteredContacts.length} ${filteredContacts.length === 1 ? 'person' : 'people'}`;
    updateFilterCounts();

    const noResults = filteredContacts.length === 0;

    const timelineNoRes = document.getElementById('timeline-no-results');
    const timelineVis = document.getElementById('timeline-vis');
    if (timelineNoRes && timelineVis) {
        timelineNoRes.style.display = noResults ? 'flex' : 'none';
        timelineVis.style.display = noResults ? 'none' : 'block';
    }

    const upcomingNoRes = document.getElementById('upcoming-no-results');
    const upcomingFeed = document.getElementById('upcoming-feed');
    if (upcomingNoRes && upcomingFeed) {
        upcomingNoRes.style.display = noResults ? 'flex' : 'none';
        upcomingFeed.style.display = noResults ? 'none' : '';
    }

    const statsNoRes = document.getElementById('stats-no-results');
    const statsContent = document.getElementById('stats-content');
    if (statsNoRes && statsContent) {
        statsNoRes.style.display = noResults ? 'flex' : 'none';
        statsContent.style.display = noResults ? 'none' : 'block';
    }

    const calBanner = document.getElementById('calendar-no-results-banner');
    if (calBanner) {
        calBanner.style.display = noResults ? 'block' : 'none';
    }

    refreshTimeline();
    if (window.Chart && document.getElementById('stats-view').classList.contains('active')) updateStats();
    if(document.getElementById('same-bday-view').classList.contains('active')) renderSame();
    if(document.getElementById('calendar-view').classList.contains('active')) {
        renderCalendar();
        if (document.getElementById('cal-quick-jump-panel').style.display === 'flex') {
            renderJumpDayGrid();
        }
    }
    if(document.getElementById('upcoming-view').classList.contains('active')) renderUpcoming();
}
