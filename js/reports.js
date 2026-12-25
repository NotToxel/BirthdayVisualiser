function updateBuildInfoUI() {
    const buildInfoDiv = document.getElementById('build-info');
    if (buildInfoDiv) {
        buildInfoDiv.style.display = 'block';
    }
    const genAtSpan = document.getElementById('build-generated-at');
    if (genAtSpan && reportGeneratedAt) {
        const created = new Date(reportGeneratedAt);
        genAtSpan.textContent = Number.isNaN(created.getTime()) ? reportGeneratedAt : created.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
        genAtSpan.dateTime = reportGeneratedAt;
    }
    const sourceSpan = document.getElementById('build-data-source');
    if (sourceSpan && reportSource) {
        sourceSpan.textContent = reportSource;
    }
    const textToHash = document.documentElement.outerHTML || "";
    let hash = 0;
    for (let i = 0; i < textToHash.length; i++) {
        hash = (hash * 31 + textToHash.charCodeAt(i)) | 0;
    }
    const hashHex = Math.abs(hash).toString(16).substring(0, 7).padStart(7, '0');
    const hashSpan = document.getElementById('build-hash');
    if (hashSpan) {
        hashSpan.textContent = hashHex;
    }
}

async function fetchReportAsset(url) {
    const response = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response;
}

async function reportDataUrl(response) {
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });
}

function trimReportIcons(css, icons) {
    const license = css.match(/^\/\*![\s\S]*?\*\//)?.[0] ?? '';
    const definitions = [];
    for (const [, selectors, declaration] of css.matchAll(/([^{}]+)\{(content:"[^"]+")\}/g)) {
        const used = selectors.trim().split(',').filter(selector => {
            const icon = selector.match(/^\.(fa-[a-z0-9-]+):before$/)?.[1];
            return icons.has(icon);
        });
        if (used.length) definitions.push(`${used.join(',')}{${declaration}}`);
    }
    const fonts = [...css.matchAll(/@font-face\{(font-family:"Font Awesome 6 (?:Free|Brands)";[^}]+)\}/g)]
        .map(([rule]) => rule.replace(/,url\([^)]*\.ttf\) format\("truetype"\)/g, ''));
    return [
        license,
        '.fa-solid,.fa-regular,.fa-brands{display:inline-block;font-style:normal;line-height:1}',
        '.fa-solid,.fa-regular{font-family:"Font Awesome 6 Free"}',
        '.fa-solid{font-weight:900}.fa-regular,.fa-brands{font-weight:400}',
        '.fa-brands{font-family:"Font Awesome 6 Brands"}',
        ...definitions,
        ...fonts
    ].join('\n');
}

async function embedReportStylesheet(link, icons) {
    const response = await fetchReportAsset(link.href);
    let css = await response.text();
    if (link.hasAttribute('data-report-icons')) css = trimReportIcons(css, icons);
    const assets = new Map();
    const urls = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)'"]+))\s*\)/gi;
    for (const [, doubleQuoted, singleQuoted, unquoted] of css.matchAll(urls)) {
        const path = doubleQuoted ?? singleQuoted ?? unquoted;
        if (path.startsWith('data:') || path.startsWith('#') || assets.has(path)) continue;
        const url = new URL(path, response.url);
        const fragment = url.hash;
        url.hash = '';
        assets.set(path, fetchReportAsset(url).then(reportDataUrl).then(data => data + fragment));
    }
    const embedded = new Map(await Promise.all([...assets].map(async ([path, data]) => [path, await data])));
    css = css.replace(urls, (original, doubleQuoted, singleQuoted, unquoted) => {
        const data = embedded.get(doubleQuoted ?? singleQuoted ?? unquoted);
        return data ? `url("${data}")` : original;
    });
    const style = document.createElement('style');
    style.textContent = css;
    link.replaceWith(style);
}

async function downloadReport() {
    const button = document.getElementById('download-report');
    const status = document.getElementById('download-report-status');
    button.disabled = true;
    status.textContent = 'Preparing offline report…';
    const now = new Date();
    const exportDate = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
    try {
        const snapshot = {
            contacts: allContacts, missing: missingContacts, reportGeneratedAt, reportSource,
            tab: document.querySelector('nav .tab.active').getAttribute('onclick').split("'")[1],
            subTab: activeSubTab, calendarMonth, calendarYear, calendarStartOfWeek,
            activeTags: [...activeTags], activeMonths: [...activeMonths], missingActiveTags: [...missingActiveTags],
            search: document.getElementById('name-search').value,
            dark: document.body.classList.contains('dark'),
            timelineGroupingEnabled, timelineGroupingSensitivity, timelinePhotoSize,
            newestFirst, timelineWindow: timeline?.getWindow(), showWesternZodiac, showChineseZodiac
        };
        const page = reportTemplate.cloneNode(true);
        const head = page.querySelector('head');
        head.querySelectorAll('link[rel="preconnect"], [data-omit-from-report]').forEach(link => link.remove());
        page.querySelectorAll('.btn-new, .new-analysis').forEach(button => button.remove());
        page.querySelector('#report-export').remove();
        // Keep script order and include dynamically created icons in the scan.
        await Promise.all([...page.querySelectorAll('script[src]')].map(async script => {
            const response = await fetchReportAsset(script.src);
            script.removeAttribute('src');
            script.removeAttribute('defer');
            script.textContent = (await response.text()).replace(/<\/script/gi, '<\\/script');
        }));
        const icons = new Set(page.outerHTML.match(/\bfa-[a-z0-9-]+\b/g));
        const assets = [...head.querySelectorAll('link[rel="stylesheet"]')].map(link => embedReportStylesheet(link, icons));
        assets.push(...[libraryUrls.vis, libraryUrls.chart].map(async url => {
            const response = await fetchReportAsset(url);
            const script = document.createElement('script');
            script.textContent = (await response.text()).replace(/<\/script/gi, '<\\/script');
            head.append(script);
        }));
        const photos = new Map();
        for (const { photo } of [...snapshot.contacts, ...snapshot.missing]) {
            if (!/^https?:/.test(photo) || photos.has(photo)) continue;
            photos.set(photo, fetchReportAsset(photo).then(async response => {
                const data = await reportDataUrl(response);
                return normalizePhoto(data);
            }).catch(() => ''));
        }
        const [, embeddedPhotos] = await Promise.all([
            Promise.all(assets),
            Promise.all([...photos].map(async ([url, photo]) => [url, await photo]))
        ]);
        const photoData = new Map(embeddedPhotos);
        const photoIndexes = new Map();
        snapshot.photos = [];
        const storePhoto = contact => {
            const photo = photoData.get(contact.photo) ?? contact.photo;
            if (!photo) return { ...contact, photo: '' };
            if (!photoIndexes.has(photo)) {
                photoIndexes.set(photo, snapshot.photos.length);
                snapshot.photos.push(photo);
            }
            return { ...contact, photo: photoIndexes.get(photo) };
        };
        snapshot.contacts = snapshot.contacts.map(storePhoto);
        snapshot.missing = snapshot.missing.map(storePhoto);
        const payload = document.createElement('script');
        payload.id = 'saved-report';
        payload.type = 'application/json';
        // Keep imported text from closing the JSON script element.
        payload.textContent = JSON.stringify(snapshot).replaceAll('<', '\\u003c');
        head.append(payload);
        const url = URL.createObjectURL(new Blob(['<!DOCTYPE html>\n', page.outerHTML], { type: 'text/html;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = `birthdays-${exportDate}.html`;
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
        status.textContent = [...photoData.values()].includes('')
            ? 'Download started. Photos that could not be embedded use initials.'
            : 'Download started.';
    } catch (error) {
        console.error('Report export failed:', error);
        status.textContent = 'Could not prepare the offline report. Check your connection and try again.';
    } finally {
        button.disabled = false;
    }
}
