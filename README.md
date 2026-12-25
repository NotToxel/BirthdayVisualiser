# 🎂 BirthdayVisualiser

**Every birthday has a place.** Explore your contacts through calendars, timelines, and a few unexpected discoveries.

[![Version](https://img.shields.io/badge/version-v2.1.0-276c58)](https://github.com/NotToxel/BirthdayVisualiser)
[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-blue.svg)](LICENSE)
[![GitHub Pages](https://img.shields.io/badge/demo-live-brightgreen)](https://nottoxel.github.io/BirthdayVisualiser/)

### [Explore BirthdayVisualiser →](https://nottoxel.github.io/BirthdayVisualiser/)

![BirthdayVisualiser landing page with contact import and a sample calendar](screenshots/screenshot-landing.png)

## Get started in moments

1. **Open the [app](https://nottoxel.github.io/BirthdayVisualiser/).** Choose **Explore the demo** to try sample contacts.
2. **Bring your people.** Upload or drop a CSV or vCard file from your contacts app.
3. **Explore.** Switch views, filter your contacts, and select anyone for their birthday details.

<details>
<summary>Need to export your contacts?</summary>

- **Google Contacts:** Export as Google CSV. [Export guide](https://support.google.com/contacts/answer/7199294).
- **Apple Contacts on Mac:** Export as vCard. [Mac guide](https://support.apple.com/en-gb/guide/contacts/adrbk1457/mac).
- **iPhone or iPad:** Export a contacts list as vCard. [iPhone guide](https://support.apple.com/en-gb/guide/iphone/iph075ddebf2/ios).
- **Other providers:** Choose CSV or vCard from your contacts export options.

</details>

## A calendar full of your people

Browse birthdays month by month, jump to a date, and see who's celebrating.

![Monthly birthday calendar with contact photos](screenshots/screenshot-calendar.png)

## See the years come together

Drag and zoom through birth years. Group photos for a wider view, or get closer to explore individual birthdays.

![Birthday timeline with photos and a contact roster](screenshots/screenshot-timeline.png)

## Know who's next

Birthday countdowns and upcoming highlights help you keep the next celebration in sight.

![Upcoming birthdays with countdowns and summary cards](screenshots/screenshot-upcoming.png)

## Discover the patterns

Find the most common birthdays, explore generations, and see how your contacts are spread across the years.

![Birthday statistics with summary cards and charts](screenshots/screenshot-stats.png)

<details>
<summary>Explore more: seasonal patterns and the contact cloud</summary>

See birthdays by month, season, and year, or explore everyone together in a photo cloud.

![Birthday patterns by year, month, and season](screenshots/screenshot-temporal.png)

![Photo cloud of demo contacts](screenshots/screenshot-cloud.png)

</details>

## Find just the people you're looking for

Search by name or combine group and month filters as you move between views.

![Name search filtering upcoming birthdays](screenshots/screenshot-filtered.png)

<details>
<summary>See group and month filters</summary>

![Contact group filters](screenshots/screenshot-filter-tags.png)

![Birth month filters](screenshots/screenshot-filter-months.png)

</details>

## Spot shared celebrations

Discover who shares a birthday, and find the contacts whose birthday details need filling in.

![Contacts grouped by shared birthday](screenshots/screenshot-same.png)

<details>
<summary>Find missing birthday details</summary>

![Contacts with missing birthday details](screenshots/screenshot-missing.png)

</details>

## Get to know each birthday

Open a contact card for their countdown, age, groups, and contact details. Adjust appearance and zodiac preferences in Settings.

<details>
<summary>See contact cards and settings</summary>

![Contact card with birthday countdown, age, and contact details](screenshots/screenshot-contact.png)

![Settings with light appearance selected](screenshots/screenshot-settings.png)

</details>

## Take it with you

On mobile, the timeline opens first. Scroll through birth years, switch between oldest and newest first, or use **Jump to** to pick a year. Birthdays without a year appear at the end. Tap a name to see contact details.

Use the bottom bar to open Calendar, Upcoming, or Stats. Tap a number in Calendar to see everyone celebrating that day. Open **More** for shared birthdays, missing details, settings, or a new analysis.

<p>
  <img src="screenshots/screenshot-mobile-landing.png" width="250" alt="Mobile landing page">
  <img src="screenshots/screenshot-mobile-calendar.png" width="250" alt="Mobile birthday calendar">
  <img src="screenshots/screenshot-mobile-timeline.png" width="250" alt="Mobile birthday timeline">
</p>

All screenshots show light mode with fictional demo contacts.

## Local development

Serve the repository root with a static HTTP server such as `npx serve .`. There is no build step. Deploy the root HTML, `styles/`, `js/`, and `demo-contacts.csv` together.

The page loads classic scripts in the order listed in `index.html`. Shared state and library loading live in `js/state.js`, and `js/app.js` connects the views. Mobile timeline rendering lives in `js/vertical-timeline.js`, with the desktop chart in `js/timeline.js`. The offline exporter in `js/reports.js` embeds these scripts and styles in one HTML file.

---

[Open the app](https://nottoxel.github.io/BirthdayVisualiser/) · Made by [NotToxel](https://github.com/NotToxel) · [AGPL-3.0 license](LICENSE)
