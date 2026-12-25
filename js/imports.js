function parseFile(e) {
    const file = e.target.files[0]; if(!file) return;
    processUploadedFile(file);
}

function showUploadError(msg) {
    document.getElementById('loading').style.display = 'none';
    document.getElementById('landing-screen').classList.remove('hidden');
    const fileLabel = document.getElementById('drop-zone-file');
    fileLabel.textContent = msg;
    fileLabel.style.display = 'block';
    fileLabel.style.color = 'var(--accent)';
    // Reset file input value so same file can be selected again
    document.getElementById('upload-input').value = "";
}

async function processUploadedFile(file) {
    const fileLabel = document.getElementById('drop-zone-file');
    fileLabel.textContent = file.name;
    fileLabel.style.display = 'block';
    fileLabel.style.color = '';

    document.getElementById('loading-text').textContent = `Processing ${file.name}…`;
    document.getElementById('landing-screen').classList.add('hidden');
    document.getElementById('loading').style.display = 'flex';

    const ext = file.name.toLowerCase();
    if (ext.endsWith('.vcf') || ext.endsWith('.vcard')) {
        const reader = new FileReader();
        reader.onload = (e) => {
            setTimeout(() => {
                try {
                    const rows = parseVCF(e.target.result);
                    validateAndProcessData(rows, file.name);
                } catch (err) {
                    showUploadError(`Failed to parse VCF file: ${err.message || err}`);
                }
            }, 100);
        };
        reader.onerror = (err) => {
            showUploadError(`Failed to read file: ${err}`);
        };
        reader.readAsText(file);
    } else {
        try { await loadLibrary('papa'); } catch (error) { showUploadError(error.message); return; }
        Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            complete: (res) => {
                validateAndProcessData(res.data, file.name);
            },
            error: (err) => {
                showUploadError(`Failed to parse CSV file: ${err.message || err}`);
            }
        });
    }
}

async function processPastedText(text) {
    const fileLabel = document.getElementById('drop-zone-file');
    const trimmed = text.trim();
    document.getElementById('loading-text').textContent = 'Preparing contact data…';
    document.getElementById('landing-screen').classList.add('hidden');
    document.getElementById('loading').style.display = 'flex';
    if (trimmed.toUpperCase().startsWith("BEGIN:VCARD")) {
        fileLabel.textContent = "Pasted VCF text data";
        fileLabel.style.display = 'block';
        fileLabel.style.color = '';

        document.getElementById('loading-text').textContent = "Processing pasted VCF data…";
        document.getElementById('landing-screen').classList.add('hidden');
        document.getElementById('loading').style.display = 'flex';

        setTimeout(() => {
            try {
                const rows = parseVCF(text);
                validateAndProcessData(rows, "Pasted VCF Content");
            } catch (err) {
                showUploadError(`Failed to parse pasted VCF content: ${err.message || err}`);
            }
        }, 100);
    } else {
        fileLabel.textContent = "Pasted CSV text data";
        fileLabel.style.display = 'block';
        fileLabel.style.color = '';

        document.getElementById('loading-text').textContent = "Processing pasted CSV data…";
        document.getElementById('landing-screen').classList.add('hidden');
        document.getElementById('loading').style.display = 'flex';

        try { await loadLibrary('papa'); } catch (error) { showUploadError(error.message); return; }
        Papa.parse(text, {
            header: true,
            skipEmptyLines: true,
            complete: (res) => {
                validateAndProcessData(res.data, "Pasted Content");
            },
            error: (err) => {
                showUploadError(`Failed to parse pasted content: ${err.message || err}`);
            }
        });
    }
}

async function loadDemo() {
    const fileLabel = document.getElementById('drop-zone-file');
    fileLabel.textContent = "demo-contacts.csv";
    fileLabel.style.display = 'block';
    fileLabel.style.color = '';

    document.getElementById('loading-text').textContent = 'Loading demo data…';
    document.getElementById('landing-screen').classList.add('hidden');
    document.getElementById('loading').style.display = 'flex';
    try {
        const [resp] = await Promise.all([fetch('demo-contacts.csv'), loadLibrary('papa')]);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const text = await resp.text();
        Papa.parse(text, {
            header: true,
            skipEmptyLines: true,
            complete: (res) => {
                validateAndProcessData(res.data, 'Demo Data (demo-contacts.csv)');
            },
            error: (err) => {
                showUploadError('Failed to parse demo CSV: ' + (err.message || err));
            }
        });
    } catch(e) {
        showUploadError('Failed to fetch demo data: ' + e.message + '. Please try uploading a file instead.');
    }
}

function parseVCF(text) {
    const unfolded = text.replace(/\r?\n[ \t]/g, '');
    const lines = unfolded.split(/\r?\n/);
    const contacts = [];
    let currentContact = null;

    for (let line of lines) {
        line = line.trim();
        if (!line) continue;

        if (line.toUpperCase() === "BEGIN:VCARD") {
            currentContact = {
                name: "",
                birthday: "",
                tags: [],
                email: "",
                phone: "",
                photo: ""
            };
            continue;
        }

        if (line.toUpperCase() === "END:VCARD") {
            if (currentContact) {
                if (!currentContact.name && currentContact.n) {
                    const parts = currentContact.n.split(';');
                    const family = parts[0] || '';
                    const given = parts[1] || '';
                    const middle = parts[2] || '';
                    currentContact.name = [given, middle, family].filter(Boolean).join(' ').trim();
                }
                contacts.push({
                    "Name": currentContact.name || "Unnamed",
                    "Birthday": currentContact.birthday,
                    "Group 1 - Name": currentContact.tags.join(" ::: "),
                    "E-mail 1 - Value": currentContact.email,
                    "Phone 1 - Value": currentContact.phone,
                    "Photo": currentContact.photo
                });
                currentContact = null;
            }
            continue;
        }

        if (!currentContact) continue;

        const colonIdx = line.indexOf(':');
        if (colonIdx === -1) continue;

        const keyPart = line.substring(0, colonIdx).trim().toUpperCase();
        const value = line.substring(colonIdx + 1).trim();

        if (keyPart.startsWith("FN")) {
            currentContact.name = value;
        } else if (keyPart.startsWith("N")) {
            currentContact.n = value;
        } else if (keyPart.startsWith("BDAY")) {
            currentContact.birthday = normalizeVcfBirthday(value);
        } else if (keyPart.startsWith("CATEGORIES") || keyPart.startsWith("X-ADDRESSBOOKSERVER-GROUP")) {
            const categories = value.split(',').map(c => c.trim()).filter(Boolean);
            currentContact.tags = currentContact.tags.concat(categories);
        } else if (keyPart.startsWith("EMAIL")) {
            if (!currentContact.email) {
                currentContact.email = value;
            }
        } else if (keyPart.startsWith("TEL")) {
            if (!currentContact.phone) {
                currentContact.phone = value;
            }
        } else if (keyPart.startsWith("PHOTO")) {
            if (keyPart.includes("ENCODING=B") || keyPart.includes("BASE64")) {
                const mimeType = keyPart.includes("PNG") ? "image/png" : "image/jpeg";
                currentContact.photo = `data:${mimeType};base64,${value}`;
            } else if (value.toLowerCase().startsWith("http") || value.startsWith("data:")) {
                currentContact.photo = value;
            }
        }
    }
    return contacts;
}

function normalizeVcfBirthday(val) {
    let clean = val.replace(/VALUE=date:?/gi, '').replace(/:/g, '').trim();
    clean = clean.split('T')[0];

    if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
        return clean;
    }
    if (/^\d{8}$/.test(clean)) {
        return `${clean.substring(0,4)}-${clean.substring(4,6)}-${clean.substring(6,8)}`;
    }
    if (/^--\d{2}-\d{2}$/.test(clean)) {
        return clean;
    }
    if (/^--\d{4}$/.test(clean)) {
        return `--${clean.substring(2,4)}-${clean.substring(4,6)}`;
    }
    let replaced = clean.replace(/[\/\.]/g, '-');
    if (/^\d{4}-\d{2}-\d{2}$/.test(replaced)) {
        return replaced;
    }
    if (/^--\d{2}-\d{2}$/.test(replaced)) {
        return replaced;
    }
    return val;
}
function validateAndProcessData(rows, sourceName) {
    try {
        if (!rows || rows.length === 0) {
            showUploadError(`"${sourceName}" contains no readable data rows.`);
            return;
        }

        // Find the first valid row to read headers
        const firstRow = rows.find(r => r && typeof r === 'object');
        if (!firstRow) {
            showUploadError(`"${sourceName}" does not contain any valid object rows.`);
            return;
        }

        const headers = Object.keys(firstRow);
        if (headers.length < 2) {
            showUploadError(`Could not detect multiple columns in "${sourceName}". Check if the delimiter is correct (comma or semicolon).`);
            return;
        }

        const find = (k) => headers.find(h => h.toLowerCase().includes(k));
        const hasNameField = find('name') || find('first name') || find('given name') || find('last name') || find('family name') || find('surname');
        const hasBdayField = find('birthday') || find('bday') || find('birth date') || find('date of birth') || find('dob') || find('birth');

        if (!hasNameField) {
            showUploadError(`Invalid contact file format: No 'Name' or 'First/Last Name' column was found in "${sourceName}".`);
            return;
        }

        if (!hasBdayField) {
            showUploadError(`Invalid contact file format: No 'Birthday' or date of birth column was found in "${sourceName}".`);
            return;
        }

        reportGeneratedAt = new Date().toISOString();
        reportSource = sourceName;

        // Successfully validated contacts data format, call main process function
        processData(rows, sourceName);
    } catch (err) {
        showUploadError(`An error occurred while validating the CSV data: ${err.message || err}`);
        console.error("Validation error:", err);
    }
}

function detectDateFormat(rows, kBday) {
    if (!kBday) return 'MD';
    let isDM = false;
    let isMD = false;
    try {
        for (const r of rows) {
            if (!r || !r[kBday]) continue;
            let raw = String(r[kBday]).replace(/ --/g,"").replace(/--/g,"").trim();
            const delim = raw.includes('/') ? '/' : '-';
            const p = raw.split(delim).map(x => parseInt(x.trim(), 10)).filter(x => !isNaN(x));
            if (p.length === 3) {
                if (p[0] > 31) continue;
                const first = p[0];
                const second = p[1];
                if (first > 12 && first <= 31) isDM = true;
                if (second > 12 && second <= 31) isMD = true;
            } else if (p.length === 2) {
                const first = p[0];
                const second = p[1];
                if (first > 12 && first <= 31) isDM = true;
                if (second > 12 && second <= 31) isMD = true;
            }
        }
    } catch (e) {
        console.warn("Date detection warning:", e);
    }
    if (isDM && !isMD) return 'DM';
    return 'MD';
}

function processData(rows, sourceName = '') {
    try {
        const v=[], inv=[], yl=[];
        // Find first non-null row to extract headers safely
        const firstRow = rows.find(r => r && typeof r === 'object');
        if (!firstRow) {
            showUploadError("The file does not contain any valid rows.");
            return;
        }
        const headers = Object.keys(firstRow);
        const find = (k) => headers.find(h => h.toLowerCase().includes(k));

        const kName = find('name');
        const kBday = find('birthday')||find('bday')||find('birth date')||find('date of birth')||find('dob')||find('birth');
        const kPhoto = find('photo')||find('avatar')||find('picture')||find('image');
        const kLabel = find('label')||find('group')||find('category');
        const kEmail = find('e-mail 1 - value')||find('email')||find('e-mail');
        const kPhone = find('phone 1 - value')||find('phone')||find('telephone')||find('tel');

        const kFirst = find('first name')||find('given name');
        const kMid = find('middle name')||find('additional name');
        const kLast = find('last name')||find('family name')||find('surname');

        const dateFormat = detectDateFormat(rows, kBday);

        rows.forEach((r,i) => {
            if (!r) return; // Safely skip empty rows
            let name = "Unnamed";
            if((kFirst && r[kFirst]) || (kLast && r[kLast])) {
                name = [r[kFirst], r[kMid], r[kLast]].filter(Boolean).join(" ").trim();
            } else if(kName && r[kName]) {
                name = r[kName].trim();
            } else {
                const anyNameCol = headers.find(h => h.toLowerCase().includes('name') && r[h]);
                if (anyNameCol) name = r[anyNameCol].trim();
            }

            const photo = normalizePhoto(r[kPhoto]);
            let tags = []; if(r[kLabel]) tags = r[kLabel].split(' ::: ').map(t=>t.replace(/\* /g,'').trim()).filter(t=>t && !['mycontacts','starred'].includes(t.toLowerCase()));

            let y=0, m=0, d=0, hasYear=false;
            if(kBday && r[kBday]) {
                let raw = r[kBday].replace(/ --/g,"").replace(/--/g,"").trim();
                const delim = raw.includes('/') ? '/' : '-';
                const p = raw.split(delim).map(x => parseInt(x.trim(), 10));

                if (p.length === 3) {
                    if (p[0] > 31) {
                        y = p[0]; m = p[1]; d = p[2]; hasYear = true;
                    } else {
                        y = p[2]; hasYear = true;
                        if (dateFormat === 'DM') { d = p[0]; m = p[1]; }
                        else { m = p[0]; d = p[1]; }
                    }
                } else if (p.length === 2) {
                    if (dateFormat === 'DM') { d = p[0]; m = p[1]; }
                    else { m = p[0]; d = p[1]; }
                }
            }

            const c = { id:i, name, y, m, d, hasYear, tags, photo, email:r[kEmail]||"", phone:r[kPhone]||"" };
            if(!isNaN(m) && !isNaN(d) && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
                v.push(c);
                if(!hasYear) yl.push(c);
            } else {
                inv.push(c);
            }
        });

        allContacts=v; missingContacts=inv; yearlessContacts=yl; filteredContacts=v;

        if (v.length === 0 && inv.length === 0) {
            showUploadError('No birthday data was parsed from this file. Try a different CSV.');
            return;
        }

        initUI();
    } catch (err) {
        showUploadError(`An error occurred while processing the CSV rows: ${err.message || err}`);
        console.error("Processing error:", err);
    }
}
