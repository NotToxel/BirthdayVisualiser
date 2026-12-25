function toggleQuickJump() {
    const panel = document.getElementById('cal-quick-jump-panel');
    if (!panel) return;
    const isShowing = panel.style.display === 'flex';
    panel.style.display = isShowing ? 'none' : 'flex';
    document.getElementById('btn-quick-jump').setAttribute('aria-expanded', String(!isShowing));
    if (!isShowing) {
        // Populate Year Select
        const yrSel = document.getElementById('jump-year-select');
        if (yrSel && yrSel.options.length === 0) {
            const currentYear = new Date().getFullYear();
            let minYear = 1900;
            if (allContacts && allContacts.length > 0) {
                const years = allContacts.filter(c => c.hasYear).map(c => c.y);
                if (years.length > 0) {
                    minYear = Math.min(...years);
                }
            }
            for (let y = currentYear + 20; y >= minYear; y--) {
                const opt = document.createElement('option');
                opt.value = y;
                opt.text = y;
                yrSel.appendChild(opt);
            }
        }
        if (yrSel) yrSel.value = calendarYear;

        // Populate Month Select
        const mSel = document.getElementById('jump-month-select');
        if (mSel && mSel.options.length === 0) {
            MONTHS.forEach((m, idx) => {
                const opt = document.createElement('option');
                opt.value = idx + 1;
                opt.text = m;
                mSel.appendChild(opt);
            });
        }
        if (mSel) mSel.value = calendarMonth;

        renderJumpDayGrid();
        yrSel.focus();
    } else {
        document.getElementById('btn-quick-jump').focus();
    }
}

function renderJumpDayGrid() {
    const yrSel = document.getElementById('jump-year-select');
    const mSel = document.getElementById('jump-month-select');
    if (!yrSel || !mSel) return;
    const y = parseInt(yrSel.value);
    const m = parseInt(mSel.value);
    const grid = document.getElementById('jump-day-grid');
    const info = document.getElementById('jump-preview-info');
    if (!grid) return;
    grid.innerHTML = '';
    info.innerText = 'Select a date to jump to';

    const mondayFirst = calendarStartOfWeek === 'Monday';
    const weekdays = mondayFirst ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    document.getElementById('jump-weekdays').replaceChildren(...weekdays.map(day => {
        const label = document.createElement('span');
        label.textContent = day;
        return label;
    }));
    const firstDay = new Date(y, m - 1, 1).getDay();
    const firstWeekday = mondayFirst ? (firstDay + 6) % 7 : firstDay;
    for (let i = 0; i < firstWeekday; i++) {
        const spacer = document.createElement('span');
        spacer.className = 'jump-day-spacer';
        grid.appendChild(spacer);
    }

    const numDays = new Date(y, m, 0).getDate();
    const dayCounts = Array(numDays + 1).fill(0);
    const dayContacts = Array(numDays + 1).fill(null).map(() => []);

    filteredContacts.forEach(c => {
        // Keep year to account so not showing their birthday in years they weren't born
        if (c.m === m && c.d <= numDays && (!c.hasYear || y >= c.y)) {
            dayCounts[c.d]++;
            dayContacts[c.d].push(c);
        }
    });

    for (let d = 1; d <= numDays; d++) {
        const count = dayCounts[d];
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'jump-day-cell' + (count ? ' has-birthday' : '');
        cell.setAttribute('aria-label', `${MONTHS[m - 1]} ${d}, ${y}: ${count} ${count === 1 ? 'birthday' : 'birthdays'}`);

        cell.innerHTML = `<div>${d}</div><div class="jump-day-count">${count > 0 ? count : ''}</div>`;

        cell.onmouseenter = () => {
            info.innerText = `${count} ${count === 1 ? 'birthday' : 'birthdays'} on ${MONTHS[m - 1]} ${d}, ${y}`;
        };
        cell.onmouseleave = () => {
            info.innerText = 'Select a date to jump to';
        };

        cell.onclick = () => {
            calendarMonth = m;
            calendarYear = y;
            renderCalendar();

            toggleQuickJump();
            if (count > 0) {
                showListModal(`${MONTHS[m - 1]} ${d}, ${y}`, "Birthdays", dayContacts[d]);
            }
        };

        grid.appendChild(cell);
    }
}
// --- Calendar Rendering ---
function toggleCalendarStartOfWeek(startDay) {
    calendarStartOfWeek = startDay;
    localStorage.setItem('calendarStartOfWeek', startDay);

    document.getElementById('cal-opt-mon').classList.toggle('active', startDay === 'Monday');
    document.getElementById('cal-opt-sun').classList.toggle('active', startDay === 'Sunday');
    document.getElementById('cal-opt-mon').setAttribute('aria-pressed', String(startDay === 'Monday'));
    document.getElementById('cal-opt-sun').setAttribute('aria-pressed', String(startDay === 'Sunday'));

    renderCalendar();
    if (document.getElementById('cal-quick-jump-panel').style.display === 'flex') renderJumpDayGrid();
}

function navigateCalendar(dir) {
    if (dir === 0) {
        calendarMonth = new Date().getMonth() + 1;
        calendarYear = new Date().getFullYear();
    } else {
        calendarMonth += dir;
        if (calendarMonth > 12) {
            calendarMonth = 1;
            calendarYear++;
        } else if (calendarMonth < 1) {
            calendarMonth = 12;
            calendarYear--;
        }
    }
    renderCalendar();
}

function renderCalendar() {
    const grid = document.getElementById('calendar-grid');
    const title = document.getElementById('calendar-title');
    if (!grid || !title) return;

    grid.innerHTML = '';

    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    title.innerText = `${monthNames[calendarMonth - 1]} ${calendarYear}`;

    const weekdaysContainer = document.getElementById('calendar-weekdays');
    if (weekdaysContainer) {
        weekdaysContainer.innerHTML = '';
        const isSmallScreen = window.innerWidth < 480;
        const daysMonFirst = isSmallScreen ? ["M", "T", "W", "T", "F", "S", "S"] : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
        const daysSunFirst = isSmallScreen ? ["S", "M", "T", "W", "T", "F", "S"] : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
        const isMondayFirst = (calendarStartOfWeek === 'Monday');
        const days = isMondayFirst ? daysMonFirst : daysSunFirst;
        days.forEach(day => {
            const div = document.createElement('div');
            div.innerText = day;
            weekdaysContainer.appendChild(div);
        });
    }

    const firstDayOfWeek = new Date(calendarYear, calendarMonth - 1, 1).getDay();
    const isMondayFirst = (calendarStartOfWeek === 'Monday');
    let firstDayIndex = isMondayFirst ? (firstDayOfWeek + 6) % 7 : firstDayOfWeek;

    const totalDays = new Date(calendarYear, calendarMonth, 0).getDate();
    const prevMonthDays = new Date(calendarYear, calendarMonth - 1, 0).getDate();

    const cells = [];
    for (let i = firstDayIndex - 1; i >= 0; i--) {
        cells.push({
            day: prevMonthDays - i,
            month: calendarMonth === 1 ? 12 : calendarMonth - 1,
            year: calendarMonth === 1 ? calendarYear - 1 : calendarYear,
            isCurrentMonth: false
        });
    }

    for (let i = 1; i <= totalDays; i++) {
        cells.push({
            day: i,
            month: calendarMonth,
            year: calendarYear,
            isCurrentMonth: true
        });
    }

    grid.classList.toggle('five-weeks', cells.length <= 35);
    const paddingCells = 42 - cells.length;
    for (let i = 1; i <= paddingCells; i++) {
        cells.push({
            day: i,
            month: calendarMonth === 12 ? 1 : calendarMonth + 1,
            year: calendarMonth === 12 ? calendarYear + 1 : calendarYear,
            isCurrentMonth: false
        });
    }

    const today = new Date();
    const todayD = today.getDate();
    const todayM = today.getMonth() + 1;
    const todayY = today.getFullYear();

    cells.forEach(cell => {
        const div = document.createElement('div');
        div.className = 'cal-cell';
        if (!cell.isCurrentMonth) div.classList.add('other-month');

        if (cell.day === todayD && cell.month === todayM && cell.year === todayY) {
            div.classList.add('today');
        }

        div.innerHTML = `<span class="cal-date-num">${cell.day}</span><div class="cal-photos-wrap"></div>`;
        const photosWrap = div.querySelector('.cal-photos-wrap');

        const matches = filteredContacts.filter(c => c.m === cell.month && c.d === cell.day && (!c.hasYear || cell.year >= c.y));
        if (matches.length) {
            div.tabIndex = 0;
            div.setAttribute('role', 'button');
            div.setAttribute('aria-label', `${monthNames[cell.month - 1]} ${cell.day}, ${matches.length} ${matches.length === 1 ? 'birthday' : 'birthdays'}`);
            div.onkeydown = event => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    div.click();
                }
            };
        }

        div.onclick = () => {
            if (matches.length > 0) {
                showListModal(`${monthNames[cell.month - 1]} ${cell.day}, ${cell.year}`, "Birthdays", matches);
            }
        };

        if (compactScreen.matches && matches.length > 1) {
            photosWrap.textContent = matches.length;
            photosWrap.classList.add('birthday-count');
            grid.appendChild(div);
            return;
        }
        const isMobile = window.innerWidth < 768;
        const isSmallMobile = window.innerWidth < 480;
        let photoSize = isMobile ? (isSmallMobile ? 22 : 30) : 42;
        if (isMobile) {
            if (matches.length >= 5) {
                photoSize = isSmallMobile ? 12 : 16;
            } else if (matches.length >= 3) {
                photoSize = isSmallMobile ? 16 : 22;
            }
        } else {
            if (matches.length >= 8) {
                photoSize = 24;
            } else if (matches.length >= 5) {
                photoSize = 32;
            }
        }

        matches.forEach(c => {
            const img = document.createElement('img');
            img.className = 'cal-avatar';
            img.src = c.photo || avatarFor(c.name);
            img.style.width = `${photoSize}px`;
            img.style.height = `${photoSize}px`;
            img.title = `${c.name} (${c.hasYear ? (calendarYear - c.y) : 'Age unknown'})`;

            img.onerror = () => {
                img.onerror = null;
                img.src = avatarFor(c.name);
            };

            img.onclick = (e) => {
                e.stopPropagation();
                showModal(c);
            };

            photosWrap.appendChild(img);
        });

        grid.appendChild(div);
    });
}

// --- Upcoming Birthdays Rendering ---
