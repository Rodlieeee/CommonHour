# Commonhour

**Meeting timezone overlap finder.** Commonhour is a responsive web tool that helps distributed teams find meeting times that fall inside everyone's working hours, across cities and time zones.

Built for the **Intern Dep Solutions — Web Development Week 1 Project** (Interactive Meeting Timezone Overlap Finder).

## Purpose

Remote teammates often work in different time zones, so finding a time that suits everyone takes guesswork. This tool shows the current local time in each selected city, lays everyone's working hours on one 24-hour timeline, highlights the hours when all of them overlap, and suggests concrete meeting slots, or says clearly when there is no common slot.

## Features

**Required**
- Add and remove cities (up to 6). Pick from a list of common cities, or type any IANA time zone such as `America/Bogota`.
- Live local clock for every city, updated every second, with the date and UTC offset.
- Start and end working hours set separately for each city. Overnight shifts such as 22:00–06:00 are supported.
- 24-hour visual timeline: one row per city plus an **Everyone** row, with the overlap shaded across all rows and a marker for the current time.
- Small labels under each row show that city's local hour, so you can read each location's time directly off the timeline.
- Suggested meeting slots inside the overlap, with each city's local time. A clear message appears when no common slot exists.
- Results recalculate as soon as a city, a working-hour value, the date, the timeline zone or the meeting length changes.
- Time zones and daylight saving are handled by the browser's `Intl.DateTimeFormat` with IANA zone ids. No UTC offsets are hard-coded.
- Responsive layout (desktop and mobile) with accessible markup: labelled controls, keyboard support, visible focus, live regions for results and errors, and a text description of the timeline for screen readers.

**Optional enhancements (all included)**
- Cities, working hours, timeline zone and meeting length are saved in **LocalStorage** and restored on the next visit.
- Meeting lengths of **30, 45, 60 or 90 minutes**.
- **Copy summary** button for each suggested meeting.
- **Validation** for incomplete ranges and ranges where the start equals the end, plus a note for overnight shifts.

**Extras**
- **Next shared window** card: a live countdown to the next time everyone is available (or how long the current one stays open), with each city's local time.
- An **analog clock** on every city card, with a light face during the day and a dark face at night.
- Timeline bars shaded from **night to day** using each city's local hours, so you can see at a glance who would be meeting late or early.
- Pick any **date**, so you can plan ahead across daylight-saving changes. The timeline notes when a day has 23 or 25 hours.
- Choose which zone the timeline is shown in: your local time or any selected city.

## How to run

No build step and no dependencies.

1. Download or clone the repository.
2. Open `index.html` in a modern browser (Chrome, Edge, Firefox or Safari).

You can also serve the folder with any static server, for example:

```bash
npx serve .
# or
python -m http.server 8000
```

then open the printed URL (for example `http://localhost:8000`).

### Running the tests

The time-zone logic has automated tests that use Node's built-in test runner (Node 18 or newer, no packages needed):

```bash
node --test tests/timezone.test.js
```

The tests cover winter and summer offsets, half-hour and 45-minute offsets (India, Nepal), spring-forward gaps, fall-back repeats, 23- and 25-hour days, overnight shifts, overlap and no-overlap cases, and overlap changes caused by daylight saving (London and New York in mid-March).

## How it works

1. For the chosen date, the app finds the start and end of that day in the timeline's zone.
2. For each city it turns the local working hours (for example 09:00–17:00 in `Asia/Tokyo`) into absolute time ranges, using `Intl.DateTimeFormat` to read the zone's real offset at that moment. This is what makes daylight saving correct.
3. It intersects every city's ranges to find when everyone is working.
4. It suggests start times on half-hour marks where the whole meeting fits inside the overlap.

## Folder structure

```
Interactive-Meeting-Timezone-Overlap-Finder/
├── index.html              Page markup
├── css/
│   └── styles.css          Responsive styles
├── js/
│   ├── timezone.js         Time-zone and overlap logic (no DOM; tested)
│   ├── cities.js           Starter list of cities → IANA zones
│   └── app.js              UI: rendering, events, clocks, LocalStorage
├── tests/
│   └── timezone.test.js    Node tests for timezone.js
├── screenshots/            Screenshots for the submission
└── README.md
```

## Screenshots

| Overlap found (Manila, Tokyo, Sydney) | No common hours (London added) |
|---|---|
| ![Overlap found](screenshots/01-overlap-desktop.png) | ![No overlap](screenshots/02-no-overlap-desktop.png) |

Mobile view:

<img src="screenshots/03-mobile.png" alt="Mobile view" width="320">

## Known limitations

- Time-zone accuracy depends on the time-zone data in the user's browser. An outdated browser may not know about recent rule changes in some countries.
- Overlaps are calculated for one calendar day of the selected timeline zone. A meeting that would cross midnight in that zone appears as two separate ranges.
- Suggested slots start on half-hour marks of the timeline zone, so a range that starts at an odd minute may begin a little later.
- Holidays, weekends and individual calendars are not considered. Only the working hours you enter are used.
- The city list is a starter set. Other places must be added by their IANA zone name (for example `Asia/Dhaka`).
- Copying uses the Clipboard API with a fallback. Some browsers may block it on `file://` pages, in which case the times can be selected and copied by hand.
- Saved settings live in one browser's LocalStorage and do not sync between devices.
- The IBM Plex fonts load from Google Fonts. Offline, the page falls back to the system font and still works.
- The "Next shared window" looks ahead 7 days from now.

## Tech stack

HTML5 · CSS3 (responsive grid/flex layout) · Vanilla JavaScript (ES6+) · `Intl.DateTimeFormat` with IANA time-zone ids · LocalStorage · Node test runner for logic tests.
