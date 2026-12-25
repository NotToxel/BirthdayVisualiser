const yearList = document.getElementById('year-list');
const jump = document.getElementById('year-jump');
const order = document.getElementById('year-order');
let newestFirst = savedReport?.newestFirst ?? false;
let verticalData, desktopData;
let desktopWindow = savedReport?.timelineWindow;
const pendingRows = new WeakMap();
const rowObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
        if (entry.isIntersecting) fillBatch(entry.target);
    }
}, { root: yearList, rootMargin: '700px 0px' });

// Reserve space for distant birthdays so year jumps don't need every photo
// and contact button in the document. Keyboard focus can also reveal a batch.
function fillBatch(batch) {
    const people = pendingRows.get(batch);
    if (!people || !batch.isConnected) return;
    rowObserver.unobserve(batch);
    pendingRows.delete(batch);
    const rows = people.map(birthdayRow);
    const focus = batch.contains(document.activeElement);
    batch.replaceWith(...rows);
    if (focus) rows[0].focus();
}

function appendPeople(section, people) {
    if (verticalData.length <= 250) {
        for (const person of people) section.append(birthdayRow(person));
        return;
    }
    for (let i = 0; i < people.length; i += 24) {
        const contacts = people.slice(i, i + 24);
        const batch = document.createElement('div');
        batch.className = 'birthday-batch';
        batch.style.setProperty('--rows', contacts.length);
        const reveal = document.createElement('button');
        reveal.textContent = 'Show birthdays';
        reveal.onfocus = reveal.onclick = () => fillBatch(batch);
        batch.append(reveal);
        section.append(batch);
        pendingRows.set(batch, contacts);
        rowObserver.observe(batch);
    }
}

compactScreen.addEventListener('change', refreshTimeline);
order.onclick = () => {
    newestFirst = !newestFirst;
    renderYears();
};
jump.onchange = () => {
    const heading = yearList.children[jump.value]?.querySelector('h3');
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: 'start' });
    jump.selectedIndex = 0;
};

// Each filter change produces a fresh array. Keep scroll position on tab changes.
async function refreshTimeline() {
    const view = document.getElementById('timeline-view');
    if (!view.classList.contains('active') || !document.getElementById('app-container').style.display) return;
    if (compactScreen.matches) {
        if (verticalData !== filteredContacts) renderYears();
        return;
    }
    try {
        await loadLibrary('vis');
    } catch {
        // The native list also works when the desktop chart is unavailable.
        view.classList.add('list-only');
        renderYears();
        return;
    }
    if (compactScreen.matches || !view.classList.contains('active')) return;
    view.classList.remove('list-only');
    if (!timeline) initTimeline();
    if (desktopData !== filteredContacts) {
        desktopData = filteredContacts;
        updateTimelineData();
        if (desktopWindow) {
            timeline.setWindow(new Date(desktopWindow.start), new Date(desktopWindow.end), { animation: false });
            desktopWindow = null;
            timelineViewInitialized = true;
            scheduleLayoutTimeline();
        }
    } else scheduleLayoutTimeline(!timelineViewInitialized);
}

function birthdayRow(contact) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'birthday-row';
    const photo = new Image(40, 40);
    photo.alt = '';
    photo.referrerPolicy = 'no-referrer';
    photo.loading = 'lazy';
    photo.decoding = 'async';
    photo.onerror = () => {
        photo.onerror = null;
        photo.src = avatarFor(contact.name);
    };
    photo.src = contact.photo || avatarFor(contact.name);
    const name = document.createElement('strong');
    name.textContent = contact.name;
    const age = getAgeAsOfToday(contact);
    if (age !== null && age >= 0) {
        const detail = document.createElement('small');
        detail.textContent = 'Age ' + age;
        name.append(detail);
    }
    const date = document.createElement('span');
    date.textContent = contact.d + ' ' + MONTHS[contact.m - 1];
    row.append(photo, name, date);
    row.onclick = () => showModal(contact);
    return row;
}

function renderYears() {
    rowObserver.disconnect();
    verticalData = filteredContacts;
    order.textContent = newestFirst ? 'Newest first' : 'Oldest first';
    order.disabled = !verticalData.length;
    jump.disabled = !verticalData.length;
    jump.replaceChildren(new Option('Jump to', ''));
    jump.options[0].disabled = true;
    const groups = new Map();
    const sorted = [...verticalData].sort((a, b) => {
        if (a.hasYear !== b.hasYear) return a.hasYear ? -1 : 1;
        const delta = (a.hasYear && a.y - b.y) || a.m - b.m || a.d - b.d;
        return (newestFirst ? -delta : delta) || a.name.localeCompare(b.name);
    });
    for (const contact of sorted) {
        const year = contact.hasYear ? contact.y : 'Year unknown';
        if (!groups.has(year)) groups.set(year, []);
        groups.get(year).push(contact);
    }
    const fragment = document.createDocumentFragment();
    for (const [year, people] of groups) {
        jump.add(new Option(year, fragment.childElementCount));
        const section = document.createElement('section');
        const heading = document.createElement('h3');
        heading.tabIndex = -1;
        heading.textContent = year;
        const count = document.createElement('small');
        count.textContent = people.length + (people.length === 1 ? ' birthday' : ' birthdays');
        heading.append(count);
        section.append(heading);
        appendPeople(section, people);
        fragment.append(section);
    }
    if (!groups.size) {
        const empty = document.createElement('p');
        empty.textContent = 'No birthdays found. Try changing your search or filters.';
        fragment.append(empty);
    }
    yearList.replaceChildren(fragment);
    yearList.scrollTop = 0;
}
