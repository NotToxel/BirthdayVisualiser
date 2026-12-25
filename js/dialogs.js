function showListModal(crit, cat, src) {
    const b=document.getElementById('list-body'); b.replaceChildren();
    const matches=src||filteredContacts.filter(c=>{
        if(cat==='Months')return MONTHS[c.m-1]===crit; if(cat==='Years')return c.y==crit;
        if(cat==='Season')return ((c.m>=3&&c.m<=5)?'Spring':(c.m>=6&&c.m<=8)?'Summer':(c.m>=9&&c.m<=11)?'Autumn':'Winter')===crit;
        if(cat==='Weekday')return ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][new Date(c.y,c.m-1,c.d).getDay()]===crit;
        if(cat==='Western Zodiac')return getZodiacSign(c.m, c.d)===crit;
        if(cat==='Chinese Zodiac')return c.hasYear && getChineseZodiac(c.y)===crit;
        if(cat==='Decades')return c.hasYear && `${Math.floor(c.y / 10) * 10}s`===crit;
        const stones = ["Garnet", "Amethyst", "Aquamarine", "Diamond", "Emerald", "Alexandrite", "Ruby", "Peridot", "Sapphire", "Opal", "Topaz", "Blue Topaz"];
        if(cat==='Birthstones')return stones[c.m - 1]===crit;
        if(cat==='Generations')return c.hasYear && getGeneration(c.y)===crit;
        return false;
    });
    document.getElementById('list-title').textContent = cat === 'Birth years' ? `${crit} · ${matches.length} ${matches.length === 1 ? 'person' : 'people'}` : `${cat}: ${crit}`;
    matches.forEach(c=>{
        const d=document.createElement('div'); d.className='list-item';
        const img = document.createElement('img');
        img.src = c.photo || avatarFor(c.name);
        img.style.cssText = 'width:28px;height:28px;border-radius:50%;object-fit:cover;';
        img.referrerPolicy = 'no-referrer'; img.alt = '';
        img.onerror = () => { img.onerror = null; img.src = avatarFor(c.name); };
        const info = document.createElement('span');
        const name = document.createElement('strong'); name.textContent = c.name;
        info.appendChild(name);
        if (cat === 'Birth years') {
            const date = document.createElement('small');
            date.textContent = `${MONTHS[c.m - 1]} ${c.d}${c.hasYear ? `, ${c.y}` : ' · year unknown'}`;
            info.appendChild(date);
        }
        d.append(img, info);
        d.onclick=()=>{showModal(c);document.getElementById('list-modal').style.display='none'}; b.appendChild(d);
    });
    document.getElementById('list-modal').style.display='flex';
    document.getElementById('contact-modal').style.display='none';
    document.getElementById('settings-modal').style.display='none';
    lastModalOpenTime = Date.now();
    document.getElementById('modal-backdrop').style.display='flex';
    document.querySelector('#list-modal .list-close').focus({ preventScroll: true });
}
const TAG_PALETTE = [
    { bg: 'rgba(99, 102, 241, 0.15)', fg: '#6366f1' },
    { bg: 'rgba(236, 72, 153, 0.15)', fg: '#ec4899' },
    { bg: 'rgba(16, 185, 129, 0.15)', fg: '#10b981' },
    { bg: 'rgba(245, 158, 11, 0.15)', fg: '#f59e0b' },
    { bg: 'rgba(59, 130, 246, 0.15)', fg: '#3b82f6' },
    { bg: 'rgba(168, 85, 247, 0.15)', fg: '#a855f7' },
    { bg: 'rgba(6, 182, 212, 0.15)', fg: '#06b6d4' },
    { bg: 'rgba(239, 68, 68, 0.15)', fg: '#ef4444' },
    { bg: 'rgba(132, 204, 22, 0.15)', fg: '#84cc16' }
];

function getTagBadgeStyle(t) {
    let hash = 0;
    for (let i = 0; i < t.length; i++) {
        hash = t.charCodeAt(i) + ((hash << 5) - hash);
    }
    const index = Math.abs(hash) % TAG_PALETTE.length;
    const item = TAG_PALETTE[index];
    return `background: ${item.bg}; color: ${item.fg}; border: 1px solid rgba(255,255,255,0.05);`;
}

function showModal(c) {
    const hasBday = (c.m >= 1 && c.m <= 12 && c.d >= 1 && c.d <= 31);
    if (document.getElementById('contact-modal').style.display !== 'flex') {
        contactModalReturnFocus = document.activeElement?.matches('button, a[href], [tabindex]') ? document.activeElement : null;
    }
    document.getElementById('m-name').textContent = c.name;
    document.getElementById('m-meta').textContent = hasBday ? `${MONTHS[c.m-1]} ${c.d}${c.hasYear ? `, ${c.y}` : ' · birth year unknown'}` : 'Birthday date unknown';
    document.getElementById('m-img').src = c.photo || avatarFor(c.name);

    const milestones = document.getElementById('m-milestones');
    const ageTile = document.getElementById('m-age-tile');
    ageTile.hidden = !c.hasYear;
    milestones.classList.toggle('single', !c.hasYear);
    document.getElementById('m-next-label').textContent = hasBday ? 'Next birthday' : 'Birthday';
    const daysUntil = hasBday ? daysUntilBirthday(c.m, c.d) : null;
    document.getElementById('m-next').textContent = !hasBday ? 'Date missing' : daysUntil === 0 ? 'Today!' : daysUntil === 1 ? 'Tomorrow' : `${daysUntil} days`;
    document.getElementById('m-next-note').textContent = hasBday ? `${MONTHS[c.m-1]} ${c.d}` : 'Add a birthday date to see a countdown';
    if (c.hasYear) {
        document.getElementById('m-age').textContent = `${getAgeAsOfToday(c)}`;
        document.getElementById('m-age-note').textContent = hasBday ? 'years old' : 'approx. years old';
    }

    const badges = document.getElementById('m-badges');
    badges.replaceChildren();
    const addBadge = (label, primary = false) => {
        const badge = document.createElement('span');
        badge.className = `modal-badge${primary ? ' modal-badge-primary' : ''}`;
        badge.textContent = label;
        badges.appendChild(badge);
    };
    if (hasBday && showWesternZodiac) {
        const sign = getZodiacSign(c.m, c.d);
        addBadge(`${getZodiacEmoji(sign)} ${sign}`, true);
    }
    if (c.hasYear && showChineseZodiac) {
        const sign = getChineseZodiac(c.y);
        addBadge(`${getChineseZodiacEmoji(sign)} ${sign}`, true);
    }
    if (c.hasYear) addBadge(getGeneration(c.y));
    document.getElementById('m-badges-section').hidden = badges.children.length === 0;

    const tags = document.getElementById('m-tags');
    tags.replaceChildren();
    (c.tags || []).forEach(tagName => {
        const tag = document.createElement('span');
        tag.className = 'tag';
        tag.textContent = tagName;
        tags.appendChild(tag);
    });
    document.getElementById('m-tags-section').hidden = tags.children.length === 0;

    const details = document.getElementById('m-details');
    details.replaceChildren();
    const addDetail = (icon, value, href) => {
        const row = document.createElement('div');
        row.className = 'detail-row';
        const symbol = document.createElement('i');
        symbol.className = `fa-solid ${icon}`;
        symbol.setAttribute('aria-hidden', 'true');
        const content = document.createElement(href ? 'a' : 'span');
        content.textContent = value;
        if (href) content.href = href;
        row.append(symbol, content);
        details.appendChild(row);
    };
    if (c.email) addDetail('fa-envelope', c.email, `mailto:${encodeURIComponent(c.email)}`);
    if (c.phone) addDetail('fa-phone', c.phone, `tel:${c.phone.replace(/[^\d+]/g, '')}`);
    if (!details.children.length) {
        const empty = document.createElement('div');
        empty.className = 'contact-empty';
        empty.textContent = 'No email or phone number on file.';
        details.appendChild(empty);
    }
    document.getElementById('contact-modal').style.display='flex';
    document.getElementById('list-modal').style.display='none';
    document.getElementById('settings-modal').style.display='none';
    lastModalOpenTime = Date.now();
    document.getElementById('modal-backdrop').style.display='flex';
    document.querySelector('#contact-modal .modal-close').focus({ preventScroll: true });
}
function closeModal(){
    const wasContactOpen = document.getElementById('contact-modal').style.display === 'flex';
    const wasSettingsOpen = document.getElementById('settings-modal').style.display === 'block';
    document.getElementById('modal-backdrop').style.display='none';
    document.getElementById('contact-modal').style.display='none';
    document.getElementById('list-modal').style.display='none';
    document.getElementById('settings-modal').style.display='none';
    if (wasContactOpen && contactModalReturnFocus?.isConnected) contactModalReturnFocus.focus({ preventScroll: true });
    if (wasContactOpen) contactModalReturnFocus = null;
    if (wasSettingsOpen && settingsModalReturnFocus?.isConnected) settingsModalReturnFocus.focus({ preventScroll: true });
    if (wasSettingsOpen) settingsModalReturnFocus = null;
}
document.getElementById('modal-backdrop').onclick=e=>{
    if(Date.now() - lastModalOpenTime < 350) return;
    if(e.target.id==='modal-backdrop')closeModal()
};
