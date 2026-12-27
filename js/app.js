/**
 * app.js — UI for Commonhour, the meeting timezone overlap finder.
 * Depends on window.TZ (js/timezone.js) and window.CITIES (js/cities.js).
 */
(function () {
  'use strict';

  const TZ = window.TZ;
  const STORAGE_KEY = 'tzOverlapFinder.v1';
  const MAX_CITIES = 6;
  const LOCAL_TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const DURATIONS = [30, 45, 60, 90];

  const DEFAULT_CITIES = [
    { name: 'Manila', country: 'Philippines', timeZone: 'Asia/Manila', start: '09:00', end: '17:00' },
    { name: 'Tokyo', country: 'Japan', timeZone: 'Asia/Tokyo', start: '09:00', end: '17:00' },
    { name: 'Sydney', country: 'Australia', timeZone: 'Australia/Sydney', start: '09:00', end: '17:00' },
  ];

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------

  const state = {
    cities: [],
    refZone: 'local', // 'local' or a city id
    date: TZ.todayIn(LOCAL_TZ),
    dateAuto: true, // follow "today" until the user picks another date
    duration: 60,
  };

  // Values from the last render, used by the clock tick.
  const view = { refStart: 0, refEnd: 0, refTz: LOCAL_TZ };

  let idCounter = 0;
  function newId() {
    idCounter += 1;
    return `c${Date.now().toString(36)}${idCounter}`;
  }

  function makeCity(c) {
    return {
      id: c.id || newId(),
      name: String(c.name),
      country: c.country ? String(c.country) : '',
      timeZone: c.timeZone,
      start: typeof c.start === 'string' ? c.start : '09:00',
      end: typeof c.end === 'string' ? c.end : '17:00',
    };
  }

  function refTimeZone() {
    if (state.refZone !== 'local') {
      const city = state.cities.find((c) => c.id === state.refZone);
      if (city) return city.timeZone;
    }
    return LOCAL_TZ;
  }

  function refLabel() {
    if (state.refZone !== 'local') {
      const city = state.cities.find((c) => c.id === state.refZone);
      if (city) return `${city.name} time`;
    }
    return 'your local time';
  }

  // ---------------------------------------------------------------------------
  // Persistence (LocalStorage)
  // ---------------------------------------------------------------------------

  function save() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ cities: state.cities, refZone: state.refZone, duration: state.duration })
      );
    } catch (err) {
      /* storage unavailable (private mode, quota): the app still works */
    }
  }

  function load() {
    let data = null;
    try {
      data = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    } catch (err) {
      data = null;
    }
    if (data && Array.isArray(data.cities)) {
      state.cities = data.cities
        .filter((c) => c && typeof c.name === 'string' && TZ.isValidTimeZone(c.timeZone))
        .slice(0, MAX_CITIES)
        .map(makeCity);
      if (typeof data.refZone === 'string') state.refZone = data.refZone;
      if (DURATIONS.includes(Number(data.duration))) state.duration = Number(data.duration);
    } else {
      state.cities = DEFAULT_CITIES.map(makeCity);
    }
    if (!state.cities.some((c) => c.id === state.refZone)) state.refZone = 'local';
    state.date = TZ.todayIn(refTimeZone());
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  const $ = (sel, root) => (root || document).querySelector(sel);

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[ch]));
  }

  function timeRange(start, end, timeZone) {
    return `${TZ.formatTime(start, timeZone)} \u2013 ${TZ.formatTime(end, timeZone)}`;
  }

  function dayBadge(t, timeZone) {
    const diff = TZ.dayDifference(t, timeZone, state.date);
    if (!diff) return '';
    const label = diff > 0 ? `+${diff} day` : `\u2212${Math.abs(diff)} day`;
    return ` <span class="day-badge" title="${escapeHtml(TZ.formatDate(t, timeZone))}">${label}</span>`;
  }

  function longDate(dateStr, timeZone) {
    const d = TZ.parseDate(dateStr);
    const noon = TZ.zonedTimeToUtc(d.year, d.month, d.day, 12, 0, timeZone);
    return new Intl.DateTimeFormat(undefined, {
      timeZone, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
    }).format(new Date(noon));
  }

  function zoneDisplayName(timeZone) {
    const last = timeZone.split('/').pop() || timeZone;
    return last.replace(/_/g, ' ');
  }

  // ---------------------------------------------------------------------------
  // Adding / removing cities
  // ---------------------------------------------------------------------------

  function cityLabel(c) {
    return `${c.name}, ${c.country}`;
  }

  function fillCityOptions() {
    const list = $('#city-options');
    const seen = new Set();
    const options = [];
    for (const c of window.CITIES) {
      options.push(`<option value="${escapeHtml(cityLabel(c))}">${escapeHtml(c.timeZone)}</option>`);
      seen.add(c.timeZone);
    }
    if (typeof Intl.supportedValuesOf === 'function') {
      for (const zone of Intl.supportedValuesOf('timeZone')) {
        if (!seen.has(zone)) options.push(`<option value="${escapeHtml(zone)}"></option>`);
      }
    }
    list.innerHTML = options.join('');
  }

  /** Resolves what the user typed into a city record, or null. */
  function resolveCity(input) {
    const q = input.trim().toLowerCase();
    if (!q) return null;
    const byLabel = window.CITIES.find((c) => cityLabel(c).toLowerCase() === q);
    if (byLabel) return byLabel;
    const byName = window.CITIES.find((c) => c.name.toLowerCase() === q);
    if (byName) return byName;
    const zone = input.trim().replace(/\s+/g, '_');
    if (zone.includes('/') || zone.toUpperCase() === 'UTC') {
      if (TZ.isValidTimeZone(zone)) {
        const canonical = new Intl.DateTimeFormat('en-US', { timeZone: zone }).resolvedOptions().timeZone;
        return { name: zoneDisplayName(canonical), country: '', timeZone: canonical };
      }
    }
    return null;
  }

  function showCityError(message) {
    const el = $('#city-error');
    el.textContent = message;
    $('#city-input').setAttribute('aria-invalid', message ? 'true' : 'false');
  }

  function addCity(event) {
    event.preventDefault();
    const input = $('#city-input');
    if (!input.value.trim()) {
      showCityError('Type a city name or time zone first.');
      input.focus();
      return;
    }
    if (state.cities.length >= MAX_CITIES) {
      showCityError(`You can compare up to ${MAX_CITIES} cities. Remove one to add another.`);
      return;
    }
    const found = resolveCity(input.value);
    if (!found) {
      showCityError(`We couldn't find "${input.value.trim()}". Choose a suggestion, or type a time zone such as Europe/London.`);
      input.focus();
      return;
    }
    if (state.cities.some((c) => c.name === found.name && c.timeZone === found.timeZone)) {
      showCityError(`${found.name} is already in the list.`);
      input.focus();
      return;
    }
    state.cities.push(makeCity(found));
    input.value = '';
    showCityError('');
    renderAll();
    // Move focus to the new city's start time so hours can be set right away.
    const last = $('#city-list').lastElementChild;
    if (last) $('input[data-field="start"]', last).focus();
  }

  function removeCity(id) {
    const index = state.cities.findIndex((c) => c.id === id);
    if (index === -1) return;
    const [removed] = state.cities.splice(index, 1);
    if (state.refZone === id) state.refZone = 'local';
    showCityError('');
    renderAll();
    announce(`${removed.name} removed.`);
    // Keep keyboard focus somewhere sensible.
    const items = $('#city-list').children;
    const next = items[index] || items[index - 1];
    if (next) $('.remove', next).focus();
    else $('#city-input').focus();
  }

  function announce(message) {
    $('#city-count').textContent = `${state.cities.length} of ${MAX_CITIES} cities. ${message}`;
  }

  // ---------------------------------------------------------------------------
  // Rendering: city cards
  // ---------------------------------------------------------------------------

  function renderCities() {
    const now = Date.now();
    $('#city-list').innerHTML = state.cities
      .map((c) => {
        const sub = [c.country, c.timeZone].filter(Boolean).map(escapeHtml).join(' \u00b7 ');
        return `
        <li class="city" data-id="${c.id}">
          <div class="city-head">
            <div>
              <h3 class="city-name">${escapeHtml(c.name)}</h3>
              <p class="city-zone">${sub}</p>
            </div>
            <button type="button" class="btn btn-quiet remove" aria-label="Remove ${escapeHtml(c.name)}">Remove</button>
          </div>
          <p class="clock">
            <time class="clock-time" data-tz="${escapeHtml(c.timeZone)}">${TZ.formatTime(now, c.timeZone, true)}</time>
          </p>
          <p class="clock-meta">
            <span class="clock-date" data-tz="${escapeHtml(c.timeZone)}">${TZ.formatDate(now, c.timeZone)}</span>
            <span aria-hidden="true">\u00b7</span>
            <span class="clock-offset" data-tz="${escapeHtml(c.timeZone)}">${offsetText(now, c.timeZone)}</span>
          </p>
          <fieldset class="hours">
            <legend>Working hours <span class="visually-hidden">in ${escapeHtml(c.name)}</span></legend>
            <div class="hours-row">
              <label>Start
                <input type="time" data-field="start" value="${escapeHtml(c.start)}" step="900" aria-describedby="msg-${c.id}">
              </label>
              <label>End
                <input type="time" data-field="end" value="${escapeHtml(c.end)}" step="900" aria-describedby="msg-${c.id}">
              </label>
            </div>
            <p class="hours-msg" id="msg-${c.id}"></p>
          </fieldset>
        </li>`;
      })
      .join('');

    $('#city-empty').hidden = state.cities.length > 0;
    $('#city-count').textContent = `${state.cities.length} of ${MAX_CITIES} cities`;
    $('#city-input').disabled = false;
  }

  function offsetText(t, timeZone) {
    const offset = TZ.formatOffset(t, timeZone);
    const abbr = TZ.zoneAbbreviation(t, timeZone);
    return abbr && abbr !== offset && !abbr.startsWith('GMT') ? `${abbr} (${offset})` : offset;
  }

  function renderRefOptions() {
    const select = $('#ref-zone');
    const opts = [`<option value="local">Your local time (${escapeHtml(LOCAL_TZ)})</option>`];
    for (const c of state.cities) {
      opts.push(`<option value="${c.id}">${escapeHtml(c.name)} (${escapeHtml(c.timeZone)})</option>`);
    }
    select.innerHTML = opts.join('');
    select.value = state.refZone;
  }

  // ---------------------------------------------------------------------------
  // Rendering: timeline and results
  // ---------------------------------------------------------------------------

  function update() {
    const refTz = refTimeZone();
    const bounds = TZ.dayBounds(state.date, refTz);
    view.refStart = bounds.start;
    view.refEnd = bounds.end;
    view.refTz = refTz;

    const checks = state.cities.map((c) => ({ city: c, check: TZ.validateHours(c.start, c.end) }));

    // Per-card validation messages.
    for (const { city, check } of checks) {
      const card = document.querySelector(`.city[data-id="${city.id}"]`);
      if (!card) continue;
      const msg = $('.hours-msg', card);
      msg.textContent = check.message;
      msg.className = `hours-msg${check.ok ? (check.overnight ? ' is-note' : '') : ' is-error'}`;
      for (const input of card.querySelectorAll('input[type="time"]')) {
        input.setAttribute('aria-invalid', check.ok ? 'false' : 'true');
      }
    }

    const invalid = checks.filter((x) => !x.check.ok).map((x) => x.city);
    const intervals = new Map(
      checks.map(({ city, check }) => [
        city.id,
        check.ok ? TZ.workingIntervals(city, bounds.start, bounds.end) : [],
      ])
    );
    const canCompare = state.cities.length >= 2 && invalid.length === 0;
    const overlaps = canCompare
      ? Array.from(intervals.values()).reduce((acc, list) => TZ.intersect(acc, list))
      : [];

    renderTimeline(refTz, bounds, intervals, overlaps, canCompare);
    renderResults(refTz, bounds, overlaps, invalid);
    save();
  }

  function pct(t) {
    return ((t - view.refStart) / (view.refEnd - view.refStart)) * 100;
  }

  function hourMarks(bounds) {
    const marks = [];
    for (let t = bounds.start, i = 0; t < bounds.end; t += TZ.HOUR, i++) marks.push({ t, i });
    return marks;
  }

  function renderTimeline(refTz, bounds, intervals, overlaps, canCompare) {
    const el = $('#timeline');
    const dayHours = Math.round((bounds.end - bounds.start) / TZ.HOUR);
    const caption = `Hours along the top are in ${refLabel()} on ${longDate(state.date, refTz)}. Small numbers under each bar are that city's local time.`;
    $('#timeline-caption').textContent =
      dayHours === 24 ? caption : `${caption} This day has ${dayHours} hours because of a daylight-saving change.`;

    if (!state.cities.length) {
      el.innerHTML = '<p class="empty">Add cities to see the timeline.</p>';
      $('#timeline-summary').textContent = 'No cities selected.';
      return;
    }

    const marks = hourMarks(bounds);
    const tickClass = (i) => (i % 6 === 0 ? 'tick-major' : i % 3 === 0 ? 'tick-mid' : 'tick-minor');

    const scale = marks
      .map(({ t, i }) => `<span class="tl-tick ${tickClass(i)}" style="left:${pct(t)}%">${TZ.formatHourShort(t, refTz)}</span>`)
      .join('');

    // Every cell gets an explicit row so the overlay can span all rows.
    const at = (row) => `style="grid-row:${row}"`;

    const rows = state.cities.map((c, index) => {
      const row = index + 2;
      const blocks = intervals.get(c.id)
        .map((iv) => `<span class="tl-block" style="left:${pct(iv.start)}%;width:${pct(iv.end) - pct(iv.start)}%"
                         title="${escapeHtml(c.name)}: ${escapeHtml(timeRange(iv.start, iv.end, c.timeZone))} local"></span>`)
        .join('');
      const local = marks
        .filter(({ i }) => i % 3 === 0)
        .map(({ t, i }) => `<span class="tl-local ${tickClass(i)}" style="left:${pct(t)}%">${TZ.formatHourShort(t, c.timeZone)}</span>`)
        .join('');
      return `
        <div class="tl-label" ${at(row)}><strong>${escapeHtml(c.name)}</strong><span>${escapeHtml(TZ.formatOffset(Date.now(), c.timeZone))}</span></div>
        <div class="tl-track" ${at(row)}><div class="tl-bar">${blocks}</div><div class="tl-locals" aria-hidden="true">${local}</div></div>`;
    });

    const overlapBlocks = overlaps
      .map((iv) => `<span class="tl-block tl-block-overlap" style="left:${pct(iv.start)}%;width:${pct(iv.end) - pct(iv.start)}%"
                       title="Everyone: ${escapeHtml(timeRange(iv.start, iv.end, refTz))}"></span>`)
      .join('');
    const overlapAt = at(state.cities.length + 2);
    const overlapRow = `
      <div class="tl-label tl-label-overlap" ${overlapAt}><strong>Everyone</strong><span>${canCompare ? (overlaps.length ? 'overlap' : 'no overlap') : '\u2014'}</span></div>
      <div class="tl-track" ${overlapAt}><div class="tl-bar tl-bar-overlap">${overlapBlocks}</div></div>`;

    const bands = overlaps
      .map((iv) => `<span class="tl-band" style="left:${pct(iv.start)}%;width:${pct(iv.end) - pct(iv.start)}%"></span>`)
      .join('');
    const gridlines = marks
      .map(({ t, i }) => `<span class="tl-line ${tickClass(i)}" style="left:${pct(t)}%"></span>`)
      .join('');

    const rowCount = state.cities.length + 2; // scale + cities + overlap
    el.innerHTML = `
      <div class="tl-grid" style="grid-template-rows:repeat(${rowCount}, auto)">
        <div class="tl-label tl-label-scale" ${at(1)}>${escapeHtml(zoneDisplayName(refTz))}</div>
        <div class="tl-track tl-scale" ${at(1)}>${scale}</div>
        ${rows.join('')}
        ${overlapRow}
        <div class="tl-overlay" aria-hidden="true">${gridlines}${bands}<span class="tl-now" hidden></span></div>
      </div>`;

    updateNowMarker();
    $('#timeline-summary').textContent = timelineSummary(refTz, intervals, overlaps);
  }

  function timelineSummary(refTz, intervals, overlaps) {
    const parts = state.cities.map((c) => {
      const spans = intervals.get(c.id).map((iv) => timeRange(iv.start, iv.end, refTz));
      return `${c.name} works ${spans.length ? spans.join(' and ') : 'no hours this day'}`;
    });
    const common = overlaps.length
      ? `Everyone is available ${overlaps.map((iv) => timeRange(iv.start, iv.end, refTz)).join(' and ')}.`
      : 'There is no time when everyone is available.';
    return `Times in ${refLabel()}. ${parts.join('. ')}. ${common}`;
  }

  function updateNowMarker() {
    const marker = $('.tl-now');
    if (!marker) return;
    const now = Date.now();
    if (now >= view.refStart && now < view.refEnd) {
      marker.hidden = false;
      marker.style.left = `${pct(now)}%`;
    } else {
      marker.hidden = true;
    }
  }

  function renderResults(refTz, bounds, overlaps, invalid) {
    const body = $('#results-body');
    const dateText = longDate(state.date, refTz);

    if (state.cities.length < 2) {
      body.innerHTML = `<p class="result-note">Add at least two cities to find hours that overlap.</p>`;
      return;
    }
    if (invalid.length) {
      const names = invalid.map((c) => escapeHtml(c.name)).join(', ');
      body.innerHTML = `<p class="result-note is-error">Fix the working hours for ${names} to see results.</p>`;
      return;
    }
    if (!overlaps.length) {
      body.innerHTML = `
        <div class="result-none">
          <p class="result-title">No common working hours on ${escapeHtml(dateText)}.</p>
          <p>The selected working hours never line up for all ${state.cities.length} cities. Try starting earlier or finishing later in one city, or remove a city.</p>
        </div>`;
      return;
    }

    const total = overlaps.reduce((sum, iv) => sum + (iv.end - iv.start), 0);
    const rangesHtml = overlaps
      .map((iv) => `
        <li>
          <strong>${escapeHtml(timeRange(iv.start, iv.end, refTz))}</strong>${dayBadge(iv.start, refTz)}
          <span class="muted">(${TZ.formatDuration(iv.end - iv.start)}, ${escapeHtml(refLabel())})</span>
        </li>`)
      .join('');

    const slots = TZ.suggestSlots(overlaps, state.duration, { alignTo: bounds.start, stepMinutes: 30, max: 3 });
    let slotsHtml;
    if (!slots.length) {
      slotsHtml = `<p class="result-note">The overlap is shorter than ${state.duration} minutes. Choose a shorter meeting length to get a suggestion.</p>`;
    } else {
      slotsHtml = `
        <h3 class="slots-heading">Suggested ${state.duration}-minute meetings</h3>
        <ol class="slots">
          ${slots.map((s, i) => slotHtml(s, i, refTz)).join('')}
        </ol>`;
    }

    body.innerHTML = `
      <div class="result-found">
        <p class="result-title">Everyone is available for ${TZ.formatDuration(total)} on ${escapeHtml(dateText)}.</p>
        <ul class="ranges">${rangesHtml}</ul>
      </div>
      ${slotsHtml}`;
    body.dataset.slots = JSON.stringify(slots);
  }

  function slotHtml(slot, index, refTz) {
    const lines = state.cities
      .map((c) => `
        <li><span class="slot-city">${escapeHtml(c.name)}</span>
          <span>${escapeHtml(timeRange(slot.start, slot.end, c.timeZone))}${dayBadge(slot.start, c.timeZone)}</span></li>`)
      .join('');
    return `
      <li class="slot">
        <div class="slot-head">
          <p class="slot-time">${escapeHtml(timeRange(slot.start, slot.end, refTz))}
            <span class="muted">${escapeHtml(refLabel())}</span></p>
          <button type="button" class="btn btn-secondary copy" data-index="${index}">Copy summary</button>
        </div>
        <ul class="slot-cities">${lines}</ul>
      </li>`;
  }

  function slotSummary(slot) {
    const lines = state.cities.map(
      (c) => `- ${c.name}: ${timeRange(slot.start, slot.end, c.timeZone)} (${TZ.formatDate(slot.start, c.timeZone)})`
    );
    return [`Meeting (${state.duration} min)`, ...lines].join('\n');
  }

  async function copySlot(index) {
    const slots = JSON.parse($('#results-body').dataset.slots || '[]');
    const slot = slots[index];
    if (!slot) return;
    const text = slotSummary(slot);
    const status = $('#copy-status');
    let copied = false;
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch (err) {
        copied = false; // permission denied or unavailable: try the fallback
      }
    }
    if (!copied) copied = legacyCopy(text);
    status.textContent = copied
      ? 'Meeting summary copied to the clipboard.'
      : 'Could not copy automatically. Select the times above and copy them manually.';
    clearTimeout(copySlot.timer);
    copySlot.timer = setTimeout(() => { status.textContent = ''; }, 4000);
  }

  /** Clipboard fallback for browsers or contexts without the async API. */
  function legacyCopy(text) {
    const focused = document.activeElement;
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (err) {
      ok = false;
    }
    area.remove();
    if (focused && typeof focused.focus === 'function') focused.focus();
    return ok;
  }

  // ---------------------------------------------------------------------------
  // Live clocks
  // ---------------------------------------------------------------------------

  function tick() {
    const now = Date.now();
    for (const el of document.querySelectorAll('.clock-time')) {
      el.textContent = TZ.formatTime(now, el.dataset.tz, true);
    }
    for (const el of document.querySelectorAll('.clock-date')) {
      el.textContent = TZ.formatDate(now, el.dataset.tz);
    }
    for (const el of document.querySelectorAll('.clock-offset')) {
      el.textContent = offsetText(now, el.dataset.tz); // changes at a DST switch
    }
    updateNowMarker();

    // Keep "today" current if the page stays open past midnight.
    if (state.dateAuto) {
      const today = TZ.todayIn(refTimeZone(), now);
      if (today !== state.date) {
        state.date = today;
        $('#meeting-date').value = today;
        update();
      }
    }
  }

  function startClock() {
    tick();
    // Align ticks to the start of each second so clocks change together.
    setTimeout(() => {
      tick();
      setInterval(tick, 1000);
    }, 1000 - (Date.now() % 1000));
  }

  // ---------------------------------------------------------------------------
  // Wiring
  // ---------------------------------------------------------------------------

  function renderAll() {
    renderCities();
    renderRefOptions();
    update();
  }

  function bindEvents() {
    $('#add-city-form').addEventListener('submit', addCity);
    $('#city-input').addEventListener('input', () => showCityError(''));

    const list = $('#city-list');
    list.addEventListener('input', (e) => {
      const input = e.target.closest('input[data-field]');
      if (!input) return;
      const id = input.closest('.city').dataset.id;
      const city = state.cities.find((c) => c.id === id);
      if (!city) return;
      city[input.dataset.field] = input.value;
      update();
    });
    list.addEventListener('click', (e) => {
      const btn = e.target.closest('.remove');
      if (btn) removeCity(btn.closest('.city').dataset.id);
    });

    $('#meeting-date').addEventListener('change', (e) => {
      const value = e.target.value;
      if (!TZ.parseDate(value)) {
        e.target.value = state.date; // ignore incomplete input
        return;
      }
      state.date = value;
      state.dateAuto = value === TZ.todayIn(refTimeZone());
      update();
    });

    $('#ref-zone').addEventListener('change', (e) => {
      state.refZone = e.target.value;
      if (state.dateAuto) {
        state.date = TZ.todayIn(refTimeZone());
        $('#meeting-date').value = state.date;
      }
      update();
    });

    $('#duration').addEventListener('change', (e) => {
      state.duration = Number(e.target.value);
      update();
    });

    $('#results-body').addEventListener('click', (e) => {
      const btn = e.target.closest('.copy');
      if (btn) copySlot(Number(btn.dataset.index));
    });
  }

  function init() {
    load();
    fillCityOptions();
    $('#meeting-date').value = state.date;
    $('#duration').value = String(state.duration);
    bindEvents();
    renderAll();
    startClock();
  }

  init();
})();
