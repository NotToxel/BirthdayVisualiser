// --- Bubble Cloud ---
let bubbleCanvas, bCtx, bubbles=[], animId, mouse={x:-999,y:-999};
let activeFrames = 0;

function startBubbleLoop() {
    bubbleCanvas=document.getElementById('bubble-canvas'); bCtx=bubbleCanvas.getContext('2d');
    const r=bubbleCanvas.parentElement.getBoundingClientRect();
    if(r.width === 0) return;

    const dpr = window.devicePixelRatio || 1;
    bubbleCanvas.width = r.width * dpr;
    bubbleCanvas.height = r.height * dpr;
    bCtx.scale(dpr, dpr);

    // Populate _daysUntil so sorting is always functional
    filteredContacts.forEach(c => {
        c._daysUntil = daysUntilBirthday(c.m, c.d);
    });

    const displayed = filteredContacts
        .slice()
        .sort((a, b) => a._daysUntil - b._daysUntil);

    const count = displayed.length; if(!count){bubbles=[]; bCtx.clearRect(0,0,r.width,r.height); document.getElementById('cloud-contact-list').replaceChildren(); return;}

    const area = r.width * r.height;
    let pxPerItem = area / count;
    let baseR = Math.sqrt(pxPerItem / Math.PI) * 0.65;
    baseR = Math.min(Math.max(baseR, 6), 65);

    const centerX = r.width / 2;
    const centerY = r.height / 2;

    // Generate concentric hexagonal grid coordinates
    const coords = [];
    const packMultiplier = 1.08; // No overlap, clean padding gap
    const spacingX = baseR * 2 * packMultiplier;
    const spacingY = baseR * Math.sqrt(3) * packMultiplier;

    // Loop wide enough to populate viewports of any aspect ratio for large lists
    for (let row = -30; row <= 30; row++) {
        for (let col = -30; col <= 30; col++) {
            let x = col * spacingX;
            if (Math.abs(row) % 2 === 1) {
                x += spacingX / 2;
            }
            let y = row * spacingY;

            // Normalized aspect-ratio distance sorting to shape the cluster to match the viewport dimensions
            const normDist = (x / r.width) ** 2 + (y / r.height) ** 2;
            coords.push({ x: centerX + x, y: centerY + y, normDist: normDist });
        }
    }
    coords.sort((a, b) => a.normDist - b.normDist);

    const existingMap = new Map(bubbles.map(b => [b.data.id, b]));

    bubbles = displayed.map((c, i) => {
        const existing = existingMap.get(c.id);
        const tx = coords[i].x;
        const ty = coords[i].y;

        if (existing) {
            existing.r = baseR;
            existing.origTx = tx;
            existing.origTy = ty;
            return existing;
        }

        // Smoothly bloom out from center
        return {
            x: centerX,
            y: centerY,
            vx: 0, vy: 0,
            r: baseR, scale: 0.1,
            origTx: tx,
            origTy: ty,
            img: (() => {
                const img = new Image();
                img.onload = () => { if (activeSubTab === 'cloud') drawBubbles(); };
                img.onerror = () => { img.onerror = null; img.src = avatarFor(c.name); };
                img.referrerPolicy = 'no-referrer';
                img.src = c.photo || avatarFor(c.name);
                return img;
            })(),
            data: c
        };
    });

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) bubbles.forEach(b => { b.x = b.origTx; b.y = b.origTy; b.scale = 1; });
    activeFrames = reducedMotion ? 0 : 60;
    drawBubbles();
    if(activeFrames && !animId) loopBubbles();

    const directory = document.getElementById('cloud-contact-list');
    directory.replaceChildren();
    displayed.forEach(c => {
        const row = document.createElement('button');
        row.type = 'button';
        row.onclick = () => showModal(c);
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
        date.textContent = `${MONTHS[c.m-1]} ${c.d}`;
        info.append(name, date);
        row.append(img, info);
        directory.appendChild(row);
    });

    const hitAt = (x, y) => bubbles.filter(b => Math.hypot(x - b.x, y - b.y) < b.r * b.scale)
        .sort((a, b) => b.scale - a.scale)[0];
    bubbleCanvas.onpointermove = e => {
        const rc = bubbleCanvas.getBoundingClientRect();
        mouse.x = e.clientX - rc.left;
        mouse.y = e.clientY - rc.top;
        const hit = hitAt(mouse.x, mouse.y);
        document.getElementById('cloud-person-name').textContent = hit?.data.name || 'Choose a contact';
        document.getElementById('cloud-person-date').textContent = hit ? `${MONTHS[hit.data.m-1]} ${hit.data.d} · select to open` : 'Select to open details';
        activeFrames = Math.max(activeFrames, 18);
        if (!animId && !reducedMotion) loopBubbles();
    };
    bubbleCanvas.onpointerleave = () => {
        mouse.x = -999; mouse.y = -999;
        document.getElementById('cloud-person-name').textContent = 'Choose a contact';
        document.getElementById('cloud-person-date').textContent = 'Select to open details';
        activeFrames = Math.max(activeFrames, 18);
        if (!animId && !reducedMotion) loopBubbles();
    };
    bubbleCanvas.onclick = e => {
        const rc = bubbleCanvas.getBoundingClientRect();
        const hit = hitAt(e.clientX - rc.left, e.clientY - rc.top);
        if (hit) showModal(hit.data);
    };
}

function stopBubbleLoop(){cancelAnimationFrame(animId);animId=null;}

function updatePhysics() {
    if (!bubbleCanvas) return;
    const width = bubbleCanvas.width / (window.devicePixelRatio || 1);
    const height = bubbleCanvas.height / (window.devicePixelRatio || 1);

    // Find if any bubble is hovered
    let hoveredBubble = null;
    bubbles.forEach(b => {
        const distToMouse = Math.sqrt((mouse.x - b.x)**2 + (mouse.y - b.y)**2);
        if (distToMouse < b.r * b.scale) {
            hoveredBubble = b;
        }
    });

    // Update each bubble's target and smoothly interpolate
    let needsUpdate = false;
    bubbles.forEach(b => {
        let tx = b.origTx;
        let ty = b.origTy;
        let targetScale = 1.0;

        if (hoveredBubble) {
            if (b === hoveredBubble) {
                targetScale = 1.25;
            } else {
                // Push neighbors away from hovered bubble
                const dx = b.origTx - hoveredBubble.origTx;
                const dy = b.origTy - hoveredBubble.origTy;
                const dist = Math.sqrt(dx*dx + dy*dy) || 0.001;
                const pushThreshold = hoveredBubble.r * 2.8;
                if (dist < pushThreshold) {
                    const force = (1.0 - dist / pushThreshold) * (hoveredBubble.r * 0.85);
                    tx += (dx / dist) * force;
                    ty += (dy / dist) * force;
                }
            }
        }

        // Smooth interpolation (lerp)
        const dx = tx - b.x;
        const dy = ty - b.y;
        const ds = targetScale - b.scale;

        b.x += dx * 0.12;
        b.y += dy * 0.12;
        b.scale += ds * 0.12;

        if (Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05 || Math.abs(ds) > 0.002) {
            needsUpdate = true;
        }
    });

    if (needsUpdate) activeFrames = Math.max(activeFrames, 2);
}

function drawBubbles() {
    if (!bubbleCanvas || !bCtx) return;
    const width = bubbleCanvas.width / (window.devicePixelRatio || 1);
    const height = bubbleCanvas.height / (window.devicePixelRatio || 1);
    bCtx.clearRect(0, 0, width, height);

    const isDark = document.body.classList.contains('dark');
    const themeBorder = isDark ? '#2e2e38' : '#e4e4e7';

    [...bubbles].sort((a, b) => a.scale - b.scale).forEach(b => {
        const s = b.r * b.scale;
        bCtx.save();
        bCtx.beginPath();
        bCtx.arc(b.x, b.y, s, 0, Math.PI*2);
        bCtx.closePath();
        bCtx.clip();

        try {
            if (b.img.complete && b.img.naturalWidth !== 0) {
                bCtx.drawImage(b.img, b.x-s, b.y-s, s*2, s*2);
            } else {
                bCtx.fillStyle = '#276c58';
                bCtx.fillRect(b.x-s, b.y-s, s*2, s*2);
                bCtx.fillStyle = '#ffffff';
                bCtx.font = `bold ${Math.max(11, Math.round(s * 0.45))}px Outfit, Inter, sans-serif`;
                bCtx.textAlign = 'center';
                bCtx.textBaseline = 'middle';

                const names = b.data.name.split(' ').filter(Boolean);
                let initials = '';
                if (names.length >= 2) {
                    initials = (names[0][0] + names[names.length-1][0]).toUpperCase();
                } else if (names.length === 1) {
                    initials = names[0].substring(0, 2).toUpperCase();
                } else {
                    initials = '??';
                }
                bCtx.fillText(initials, b.x, b.y);
            }
        } catch(e) {
            bCtx.fillStyle = '#276c58';
            bCtx.fillRect(b.x-s, b.y-s, s*2, s*2);
        }

        bCtx.strokeStyle = themeBorder;
        bCtx.lineWidth = Math.max(1.5, Math.round(s * 0.04));
        bCtx.stroke();
        bCtx.restore();
    });
}

function loopBubbles() {
    if (!bubbleCanvas || !bCtx) return;
    if (activeFrames > 0) {
        updatePhysics();
        activeFrames--;
        drawBubbles();
        animId = requestAnimationFrame(loopBubbles);
    } else {
        animId = null;
    }
}

// --- Heatmap ---
function drawHeatmap() {
    const cvs=document.getElementById('heatmap-canvas'); if(!cvs)return;
    const ctx=cvs.getContext('2d'); const r=cvs.parentElement.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr=window.devicePixelRatio||1; cvs.width=r.width*dpr; cvs.height=r.height*dpr; ctx.scale(dpr,dpr);
    const years = filteredContacts.filter(c=>c.hasYear).map(c=>c.y);
    const readout = document.getElementById('heatmap-readout');
    if(!years.length) { readout.textContent = 'No birth years in this selection.'; cvs.onclick = null; return; }
    const minY=Math.min(...years), maxY=Math.max(...years), range=maxY-minY+1;
    const xPad=46, yPad=24, cellW=(r.width-xPad)/range, cellH=(r.height-yPad)/12;
    const counts={}; filteredContacts.filter(c=>c.hasYear).forEach(c=>{counts[`${c.y}-${c.m}`]=(counts[`${c.y}-${c.m}`]||0)+1});
    const maxC=Math.max(...Object.values(counts),1);

    const isDark = document.body.classList.contains('dark');
    ctx.font="600 11px Inter, sans-serif"; ctx.textAlign="right"; ctx.textBaseline="middle";
    ctx.fillStyle = isDark ? '#c3cec3' : '#5e6b63';
    for(let m=1;m<=12;m++) ctx.fillText(MONTHS[m-1], xPad-5, (m-1)*cellH+cellH/2);
    let lastYearLabelX = -Infinity;
    for(let y=minY; y<=maxY; y++){
        for(let m=1; m<=12; m++){
            const c=counts[`${y}-${m}`]||0;
            ctx.fillStyle=c>0?`rgba(${isDark ? '157, 212, 181' : '39, 108, 88'}, ${(c/maxC)*0.72+0.24})`:(isDark?'#2a3d33':'#f0eee7');
            ctx.fillRect(xPad+(y-minY)*cellW, (m-1)*cellH, Math.max(cellW-2,1), cellH-2);
        }
        const labelX = xPad+(y-minY)*cellW+cellW/2;
        if((y===minY||y===maxY||y%5===0) && labelX-lastYearLabelX>=48){
            ctx.fillStyle = isDark ? '#c3cec3' : '#5e6b63';
            ctx.textAlign="center";
            ctx.fillText(y, labelX, r.height-8);
            lastYearLabelX = labelX;
        }
    }
    readout.textContent = `${range} birth ${range === 1 ? 'year' : 'years'} represented. Tap a filled cell to see contacts.`;
    cvs.onpointermove = e => {
        const x=e.offsetX-xPad, y=e.offsetY;
        const yI=Math.floor(x/cellW), mI=Math.floor(y/cellH);
        if (yI < 0 || yI >= range || mI < 0 || mI >= 12) return;
        const count = counts[`${minY+yI}-${mI+1}`] || 0;
        readout.textContent = `${MONTHS[mI]} ${minY+yI} · ${count} ${count === 1 ? 'contact' : 'contacts'}`;
    };
    cvs.onpointerleave = () => { readout.textContent = `${range} birth ${range === 1 ? 'year' : 'years'} represented. Tap a filled cell to see contacts.`; };
    cvs.onclick=e=>{
        const x=e.offsetX-xPad, y=e.offsetY; if(x<0)return;
        const yI=Math.floor(x/cellW), mI=Math.floor(y/cellH);
        if(yI>=0 && mI>=0 && mI<12){
            const matches=filteredContacts.filter(c=>c.hasYear&&c.y===(minY+yI)&&c.m===(mI+1));
            if(matches.length) showListModal(`${MONTHS[mI]} ${minY+yI}`, "Heatmap", matches);
        }
    };
}
new ResizeObserver(() => {
    if(document.getElementById('stats-view').classList.contains('active')) {
        if (activeSubTab === 'temporal') drawHeatmap();
        if (activeSubTab === 'cloud') startBubbleLoop();
    }
}).observe(document.getElementById('stats-content'));

// --- Stats ---
function updateStats() {
    if (!window.Chart) return;
    if(document.getElementById('stats-view').classList.contains('active')) {
        if (activeSubTab === 'cloud') startBubbleLoop();
        if (activeSubTab === 'temporal') drawHeatmap();
    }
    const get=(f)=>{const d={};filteredContacts.forEach(c=>{const k=f(c);if(k)d[k]=(d[k]||0)+1});return d};

    // KPIs
    const agedContacts = filteredContacts.filter(c => c.hasYear);
    let avgAge = "N/A";
    if (agedContacts.length > 0) {
        const sumAge = agedContacts.reduce((sum, c) => sum + getAgeAsOfToday(c), 0);
        avgAge = Math.round(sumAge / agedContacts.length) + " yrs";
    }

    const dayCounts = {};
    filteredContacts.forEach(c => {
        const k = `${c.m}-${c.d}`;
        dayCounts[k] = (dayCounts[k] || 0) + 1;
    });
    let maxDayCount = 0;
    Object.values(dayCounts).forEach(count => {
        if (count > maxDayCount) maxDayCount = count;
    });
    let kpiCommonDay = "N/A";
    if (maxDayCount >= 2) {
        const matches = Object.entries(dayCounts)
            .filter(([_, count]) => count === maxDayCount)
            .map(([k, _]) => {
                const [m, d] = k.split('-').map(Number);
                return `${MONTHS[m-1]} ${d}`;
            });
        // Limit long joint lists to avoid layout squishing
        const displayList = matches.length > 3 ? matches.slice(0, 3).join(', ') + '…' : matches.join(', ');
        kpiCommonDay = `${displayList} (${maxDayCount} people)`;
    }

    // Western Zodiac KPI
    const westCard = document.getElementById('kpi-card-western-zodiac');
    if (westCard) westCard.style.display = showWesternZodiac ? 'block' : 'none';
    if (showWesternZodiac) {
        const wCounts = {};
        filteredContacts.forEach(c => {
            const z = getZodiacSign(c.m, c.d);
            wCounts[z] = (wCounts[z] || 0) + 1;
        });
        let maxW = "N/A";
        let maxWCount = 0;
        Object.entries(wCounts).forEach(([z, count]) => {
            if (count > maxWCount) { maxW = z; maxWCount = count; }
        });
        document.getElementById('kpi-common-zodiac').innerText = maxW;
    }

    // Chinese Zodiac KPI
    const chinCard = document.getElementById('kpi-card-chinese-zodiac');
    if (chinCard) chinCard.style.display = showChineseZodiac ? 'block' : 'none';
    if (showChineseZodiac) {
        const cCounts = {};
        filteredContacts.forEach(c => {
            if (c.hasYear) {
                const z = getChineseZodiac(c.y);
                if (z !== "N/A") {
                    cCounts[z] = (cCounts[z] || 0) + 1;
                }
            }
        });
        let maxC = "N/A";
        let maxCCount = 0;
        Object.entries(cCounts).forEach(([z, count]) => {
            if (count > maxCCount) { maxC = z; maxCCount = count; }
        });
        document.getElementById('kpi-common-chinese-zodiac').innerText = maxC;
    }

    const upcomingCount = filteredContacts.filter(c => daysUntilBirthday(c.m, c.d) <= 30).length;

    document.getElementById('kpi-avg-age').innerText = avgAge;
    document.getElementById('kpi-common-day').innerText = kpiCommonDay;
    document.getElementById('kpi-upcoming').innerText = upcomingCount;

    // Charts
    const yD=get(c=>c.hasYear?c.y:null);
    const yKeys = Object.keys(yD).sort((a,b)=>Number(a)-Number(b));
    const yData = yKeys.map(k=>yD[k]);
    upChart('chart-years','bar',yKeys,yData,'Years');

    // Decades of Birth
    const decD = get(c => {
        if (!c.hasYear) return null;
        const dec = Math.floor(c.y / 10) * 10;
        return `${dec}s`;
    });
    const decKeys = Object.keys(decD).sort((a,b)=>parseInt(a)-parseInt(b));
    const decData = decKeys.map(k=>decD[k]);
    upChart('chart-decades', 'bar', decKeys, decData, 'Decades');

    const genD = get(c => c.hasYear ? getGeneration(c.y) : null);
    const genLabels = ["Boomers", "Gen X", "Millennials", "Gen Z", "Gen Alpha", "Silent Gen"].filter(g => genD[g] !== undefined);
    const genData = genLabels.map(g => genD[g] || 0);
    upChart('chart-generations', 'doughnut', genLabels, genData, 'Generations');

    // Western Zodiac Chart
    const westChartCard = document.getElementById('card-zodiac-western');
    if (westChartCard) westChartCard.style.display = showWesternZodiac ? 'flex' : 'none';
    if (showWesternZodiac) {
        const zodiacLabels = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
        const zodD = get(c => getZodiacSign(c.m, c.d));
        const zodData = zodiacLabels.map(z => zodD[z] || 0);
        upChart('chart-zodiac', 'bar', zodiacLabels, zodData, 'Western Zodiac');
    }

    // Chinese Zodiac Chart
    const chinChartCard = document.getElementById('card-zodiac-chinese');
    if (chinChartCard) chinChartCard.style.display = showChineseZodiac ? 'flex' : 'none';
    if (showChineseZodiac) {
        const zodData = CHINESE_ZODIACS.map(z => {
            return filteredContacts.filter(c => c.hasYear && getChineseZodiac(c.y) === z).length;
        });
        upChart('chart-zodiac-chinese', 'bar', CHINESE_ZODIACS, zodData, 'Chinese Zodiac');
    }

    const mD=get(c=>MONTHS[c.m-1]), sD=get(c=>((c.m>=3&&c.m<=5)?'Spring':(c.m>=6&&c.m<=8)?'Summer':(c.m>=9&&c.m<=11)?'Autumn':'Winter'));
    const wD=get(c=>c.hasYear?['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][new Date(c.y,c.m-1,c.d).getDay()]:null);

    upChart('chart-months','bar',MONTHS,MONTHS.map(m=>mD[m]||0),'Months');
    upChart('chart-season','doughnut',['Spring','Summer','Autumn','Winter'],['Spring','Summer','Autumn','Winter'].map(s=>sD[s]||0),'Season');
    upChart('chart-weekday','bar',['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map(d=>wD[d]||0),'Weekday');

    // Birthstones Chart
    const BIRTHSTONES = ["Garnet", "Amethyst", "Aquamarine", "Diamond", "Emerald", "Alexandrite", "Ruby", "Peridot", "Sapphire", "Opal", "Topaz", "Blue Topaz"];
    const stoneD = get(c => BIRTHSTONES[c.m - 1]);
    const stoneData = BIRTHSTONES.map(s => stoneD[s] || 0);
    upChart('chart-stones', 'bar', BIRTHSTONES, stoneData, 'Birthstones');
}

function upChart(id,type,l,d,t){
    const canvas = document.getElementById(id);
    if (!canvas.closest('.sub-view.active')) return;
    const ctx=canvas.getContext('2d'); if(chartInstances[id])chartInstances[id].destroy();
    const isDark = document.body.classList.contains('dark');
    const textColor = isDark ? '#f3f4ec' : '#24352e';
    const gridColor = isDark ? '#3f5145' : '#dedfd5';

    const palette = ['#276c58', '#d96142', '#92b49b', '#e3b971', '#6d897a', '#b88068'];
    const bgColor = type === 'doughnut' ? Array.from({length:l.length}, (_, i) => palette[i % palette.length]) : (isDark ? '#9dd4b5' : '#276c58');

    chartInstances[id]=new Chart(ctx,{
        type:type,
        data:{
            labels:l,
            datasets:[{
                label:t,
                data:d,
                backgroundColor:bgColor,
                borderWidth: type === 'doughnut' ? 2 : 0,
                borderColor: isDark ? '#20322a' : '#fffefb',
                borderRadius: type === 'bar' ? 3 : 0,
            }]
        },
        options:{
            responsive:true,
            maintainAspectRatio: true,
            aspectRatio: type === 'doughnut' ? 1.3 : 2,
            plugins: {
                legend: {
                    display: type === 'doughnut',
                    labels: {
                        color: textColor,
                        font: { family: "'Inter', sans-serif", size: 12, weight: '500' },
                        padding: 16,
                        usePointStyle: true,
                        pointStyle: 'circle',
                    }
                }
            },
            scales: type === 'doughnut' ? {} : {
                x: {
                    grid: { color: gridColor, drawBorder: false },
                    ticks: { color: textColor, font: { family: "'Inter', sans-serif", size: 11 } }
                },
                y: {
                    grid: { color: gridColor, drawBorder: false },
                    ticks: { color: textColor, font: { family: "'Inter', sans-serif", size: 11 }, precision: 0 }
                }
            },
            onClick:(e,el)=>{
                if(el.length) {
                    showListModal(l[el[0].index],t);
                } else {
                    const chart = chartInstances[id];
                    if(chart && chart.scales && chart.scales.x) {
                        const index = Math.round(chart.scales.x.getValueForPixel(e.x));
                        if(index >= 0 && index < l.length) {
                            showListModal(l[index], t);
                        }
                    }
                }
            }
        }
    });
}
