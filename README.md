# 🎂 BirthdayVisualiser

**Every birthday has a place.** Turn a contact export into an interactive calendar, explore birth years, and discover patterns across your people.

[![Version](https://img.shields.io/badge/version-v2.0.1-276c58)](https://github.com/NotToxel/BirthdayVisualiser)
[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-blue.svg)](LICENSE)
[![GitHub Pages](https://img.shields.io/badge/demo-live-brightgreen)](https://nottoxel.github.io/BirthdayVisualiser/)

**[Open BirthdayVisualiser →](https://nottoxel.github.io/BirthdayVisualiser/)** · [Getting started](#getting-started) · [Features](#features) · [Import formats](#supported-file-formats) · [Run locally](#run-locally) · [Privacy](#privacy)

No account or build step required. Contact files are processed in your browser.

![Landing page with contact import and sample calendar](screenshots/screenshot-landing.png)

## Getting started

1. Open the [live app](https://nottoxel.github.io/BirthdayVisualiser/).
2. Choose **Explore the demo** to try the fictional [sample contacts](demo-contacts.csv), or select **Choose your contacts file** to import CSV or vCard. You can also drag a file onto the upload area or paste contact data on the landing page.
3. Switch between **Timeline**, **Calendar**, **Upcoming**, **Statistics**, **Same Birthday**, and **Missing Data**.
4. Search by name or filter by tags and months. Select a person to open their contact card.

Desktop opens on Timeline; mobile opens on Calendar. On mobile, bottom navigation provides the main views, with **Same Birthday**, **Missing Data**, and **Settings** under **More**. Choose **New** to start another analysis.

## Features

All screenshots show the current interface in light mode with bundled demo contacts. Dates, ages, and countdowns reflect when the screenshots were taken.

### Birthday timeline

Explore birth years with photo markers, an overview scrubber, and a draggable timeline. Hold **Ctrl** while scrolling to zoom, use **Fit all** to see the full range, and toggle **Group photos** to control grouping at wider zoom levels. The **In this window** roster makes people in the visible range easy to find and open.

![Birthday timeline with photo markers, scrubber, and contact roster](screenshots/screenshot-timeline.png)

### Monthly calendar

See birthdays in a monthly grid with contact photos and birthday density. Navigate with **Prev**, **Next**, **Today**, or the mouse wheel; **Select Date** opens a date selector with a heatmap preview. Choose Monday or Sunday as the start of the week.

![Monthly birthday calendar with navigation and week-start controls](screenshots/screenshot-calendar.png)

### Upcoming birthdays

Find the next celebration in a countdown list, with urgency indicators, summaries for the next seven and thirty days, and the busiest upcoming week. Open a person from the list for more detail.

![Upcoming birthdays with countdowns and summary cards](screenshots/screenshot-upcoming.png)

### Statistics and contact cloud

Statistics has three tabs:

- **Overview** — Average age, most common birthday, upcoming birthdays, and charts for birth years, decades, generations, and zodiac signs. Age and year-based insights use contacts with a known birth year.
- **Temporal** — A birth-year/month heatmap and charts for months, seasons, weekdays of birth, and birthstones. Select chart segments or filled heatmap cells to inspect the people behind them.
- **Cloud** — A photo-based contact cloud with hover and selection interactions, plus an expandable contact list.

![Statistics overview with summary cards and distribution charts](screenshots/screenshot-stats.png)

<details>
<summary>See temporal patterns and the contact cloud</summary>

![Temporal statistics with a birth-year/month heatmap](screenshots/screenshot-temporal.png)

![Contact cloud showing demo contacts together](screenshots/screenshot-cloud.png)

</details>

### Search and filters

Combine name search, contact tags, and birth months across Timeline, Calendar, Upcoming, Statistics, and Same Birthday. The result count updates with your selection; active filter badges let you remove individual tags or months. Missing Data has its own tag filter.

![Name search narrowing upcoming birthdays to matching contacts](screenshots/screenshot-filtered.png)

<details>
<summary>See tag and month controls</summary>

![Tag filter dropdown with contact groups and counts](screenshots/screenshot-filter-tags.png)

![Month filter dropdown with month selections and counts](screenshots/screenshot-filter-months.png)

</details>

### Shared birthdays and missing details

**Same Birthday** groups people who share a month and day. **Missing Data** identifies contacts without a usable birthday or without a birth year, so you can see which details need attention in your source contacts. Birthdays without a year still appear in birthday views, with age unavailable.

![Shared birthday groups with contact links](screenshots/screenshot-same.png)

![Missing birthday details in an audit list](screenshots/screenshot-missing.png)

### Contact cards and preferences

Select a person to see their birthday, countdown, age when known, groups, and available email or phone links. Cards also show generation and optional zodiac details.

Settings provides appearance choices and controls for Western and Chinese zodiac details. **About this report** shows the source, creation time, version, and build information. Preferences, including timeline grouping and calendar week start, are remembered in this browser.

<details>
<summary>See a contact card and settings</summary>

![Contact card with countdown, age, groups, and contact details](screenshots/screenshot-contact.png)

![Settings with light appearance selected and birthday-detail preferences](screenshots/screenshot-settings.png)

</details>

### On mobile

Responsive controls and bottom navigation keep the same collection accessible on smaller screens. Calendar opens first after import, and Timeline remains one tap away.

<p>
  <img src="screenshots/screenshot-mobile-landing.png" width="250" alt="Mobile landing page with contact import and demo action">
  <img src="screenshots/screenshot-mobile-calendar.png" width="250" alt="Mobile birthday calendar with bottom navigation">
  <img src="screenshots/screenshot-mobile-timeline.png" width="250" alt="Mobile birthday timeline with search and grouping controls">
</p>

## Supported file formats

- **CSV (`.csv`)** — Contact exports with a header row. PapaParse detects delimiters, including comma-separated and tab-separated data; the bundled demo is tab-separated.
- **vCard (`.vcf`, `.vcard`)** — Contact records with names, birthdays, categories, photos, and contact details where available.

### CSV headers and dates

The importer matches common headers without case sensitivity:

- **Name:** `Name`, or components such as `First Name` / `Given Name`, `Middle Name` / `Additional Name`, and `Last Name` / `Family Name` / `Surname`.
- **Birthday:** `Birthday`, `Bday`, `Birth Date`, `Date of Birth`, or `DOB`.
- **Groups:** Headers containing `Label`, `Group`, or `Category`. Multiple CSV groups use ` ::: ` as the separator, as in Google-style exports.
- **Photo:** Headers containing `Photo`, `Avatar`, `Picture`, or `Image`.
- **Email and phone:** Common email and phone headers, including Google export columns such as `E-mail 1 - Value` and `Phone 1 - Value`.

CSV input needs both a name column and a birthday column, even when some birthday cells are blank. Prefer `YYYY-MM-DD` for full dates. Slash-separated day/month or month/day dates are inferred from the file; when every date is ambiguous, the importer defaults to month-first. Use a consistent format throughout the file. Yearless dates such as `--08-09` are also supported.

For example:

```csv
Name,Birthday,Group Membership,E-mail 1 - Value
Alex Morgan,1990-08-09,Friends,alex@example.com
Sam Taylor,--05-04,Family,sam@example.com
Jamie Patel,,Friends,jamie@example.com
```

Alex has a full birthday, Sam has a birthday without a year, and Jamie appears in Missing Data.

### Export your contacts

Export your contact collection from your provider, then import the downloaded file:

- **Google Contacts:** Choose Google CSV. See [Google's export guide](https://support.google.com/contacts/answer/7199294).
- **Apple Contacts on Mac:** Export a vCard. See [Apple's Mac export guide](https://support.apple.com/en-gb/guide/contacts/adrbk1457/mac).
- **iPhone or iPad:** Export a contacts list as a vCard. See [Apple's iPhone contacts guide](https://support.apple.com/en-gb/guide/iphone/iph075ddebf2/ios).
- **Outlook and other providers:** Export CSV or vCard from the provider's contacts tools.

## Privacy

Your contact file is parsed locally in the browser and is not uploaded by the app. Embedded photos are displayed locally; HTTP or HTTPS photo URLs cause image requests to their hosts. Missing or inaccessible images fall back to locally generated initials. The demo uses fictional contacts with sample photos from an external host.

Fonts, icons, timeline assets, and parsing/chart libraries load from external services. Core import libraries load when you import or start the demo; Chart.js loads when you first open Statistics. An internet connection is needed for resources that are not already cached. This is not a fully offline bundle.

Browser storage remembers preferences. Contact data is held in the current page's memory; reload and import again to start a fresh session.

## Run locally

Serve the repository with any static HTTP server. With Python 3 installed, run this command from the project folder:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open [localhost:8000](http://localhost:8000). Serving over HTTP allows the demo's `fetch('demo-contacts.csv')` request to work; opening `index.html` directly as a file may block that request.

There is no package installation, compilation, or application backend. Edit `index.html`, refresh the browser, and check desktop and mobile widths. Use fictional contacts for documentation screenshots.

### Project layout

- [`index.html`](index.html) — Application markup, styles, and JavaScript.
- [`demo-contacts.csv`](demo-contacts.csv) — Fictional sample contact data.
- [`screenshots/`](screenshots/) — Light-mode screenshots used in this README.
- [`PRODUCT.md`](PRODUCT.md) — Product purpose and capabilities.
- [`DESIGN.md`](DESIGN.md) — Visual system and interaction guidance.
- [`LICENSE`](LICENSE) — License terms.

### Technology

Built with HTML, CSS, and JavaScript, using [vis.js](https://visjs.org/) for the timeline, [Chart.js](https://www.chartjs.org/) for statistics, [PapaParse](https://www.papaparse.com/) for CSV import, and [Font Awesome](https://fontawesome.com/) for icons. Outfit and Inter are loaded through Google Fonts. The live app is hosted on GitHub Pages.

### Troubleshooting

- **Demo does not load:** Use the live app or a local HTTP server, and check that external library requests are allowed.
- **No birthday column detected:** Include a header row with a supported name field and birthday field.
- **Dates look swapped:** Convert ambiguous slash-separated dates to `YYYY-MM-DD` before importing.
- **A person is absent from a view:** Clear search, tags, and month filters, then check Missing Data for an absent or incomplete birthday.
- **Photos show initials:** The source image may be absent, blocked, or unreachable; the contact is still available.

## License

Licensed under the **GNU Affero General Public License v3.0**. See [LICENSE](LICENSE) for details.

Made by [NotToxel](https://github.com/NotToxel).
