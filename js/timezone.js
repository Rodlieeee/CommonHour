/**
 * timezone.js — pure time-zone logic for Commonhour (meeting timezone overlap finder).
 *
 * Everything here works with absolute instants (milliseconds since the Unix
 * epoch) and IANA time-zone identifiers such as "Asia/Manila". UTC offsets are
 * never hard-coded: they are read from the browser's Intl.DateTimeFormat, so
 * daylight-saving transitions are handled by the platform's time-zone data.
 *
 * Works in the browser (exposes window.TZ) and in Node (module.exports) so the
 * logic can be tested without a browser.
 */
(function (root) {
  'use strict';

  const MINUTE = 60 * 1000;
  const HOUR = 60 * MINUTE;

  // ---------------------------------------------------------------------------
  // Low-level helpers
  // ---------------------------------------------------------------------------

  const partsFormatters = new Map();

  function partsFormatter(timeZone) {
    let f = partsFormatters.get(timeZone);
    if (!f) {
      f = new Intl.DateTimeFormat('en-US', {
        timeZone,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      partsFormatters.set(timeZone, f);
    }
    return f;
  }

  /** Returns true when the runtime recognises the IANA time-zone id. */
  function isValidTimeZone(timeZone) {
    if (typeof timeZone !== 'string' || !timeZone) return false;
    try {
      new Intl.DateTimeFormat('en-US', { timeZone });
      return true;
    } catch (err) {
      return false;
    }
  }

  /** Wall-clock parts of instant `t` in `timeZone` (month is 1-based). */
  function getZonedParts(t, timeZone) {
    const out = {};
    for (const p of partsFormatter(timeZone).formatToParts(new Date(t))) {
      if (p.type !== 'literal') out[p.type] = Number(p.value);
    }
    if (out.hour === 24) out.hour = 0; // some older engines report midnight as 24
    return out;
  }

  /** UTC offset of `timeZone` at instant `t`, in milliseconds (e.g. +8h for Manila). */
  function getOffset(t, timeZone) {
    const p = getZonedParts(t, timeZone);
    const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    return asUtc - Math.floor(t / 1000) * 1000;
  }

  /**
   * Converts a wall-clock time in `timeZone` to an absolute instant.
   * - Ambiguous times (clocks fall back) resolve to the first occurrence.
   * - Non-existent times (clocks spring forward) move forward past the gap.
   */
  function zonedTimeToUtc(year, month, day, hour, minute, timeZone) {
    const guess = Date.UTC(year, month - 1, day, hour, minute);
    const o1 = getOffset(guess, timeZone);
    const t1 = guess - o1;
    const o2 = getOffset(t1, timeZone);
    if (o2 === o1) return t1;
    const t2 = guess - o2;
    if (getOffset(t2, timeZone) === o2) return t2;
    return Math.max(t1, t2); // inside a DST gap
  }

  // ---------------------------------------------------------------------------
  // Dates and times as strings
  // ---------------------------------------------------------------------------

  /** "YYYY-MM-DD" -> {year, month, day}, or null if malformed. */
  function parseDate(str) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str || '');
    if (!m) return null;
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    const check = new Date(Date.UTC(year, month - 1, day));
    if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
    return { year, month, day };
  }

  /** "HH:MM" -> minutes after midnight, or null if malformed. */
  function parseTime(str) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(str || '');
    if (!m) return null;
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h > 23 || min > 59) return null;
    return h * 60 + min;
  }

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function formatDateParts(d) {
    return `${d.year}-${pad(d.month)}-${pad(d.day)}`;
  }

  /** Calendar arithmetic on a {year, month, day} (no time zone involved). */
  function addDays(d, n) {
    const dt = new Date(Date.UTC(d.year, d.month - 1, d.day + n));
    return { year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, day: dt.getUTCDate() };
  }

  /** Today's date ("YYYY-MM-DD") in `timeZone`. */
  function todayIn(timeZone, now) {
    const p = getZonedParts(now === undefined ? Date.now() : now, timeZone);
    return formatDateParts(p);
  }

  /**
   * Start and end instants of the calendar day `dateStr` in `timeZone`.
   * A day is 23 or 25 hours long when it contains a DST transition.
   */
  function dayBounds(dateStr, timeZone) {
    const d = parseDate(dateStr);
    if (!d) throw new Error(`Invalid date: ${dateStr}`);
    const next = addDays(d, 1);
    return {
      start: zonedTimeToUtc(d.year, d.month, d.day, 0, 0, timeZone),
      end: zonedTimeToUtc(next.year, next.month, next.day, 0, 0, timeZone),
    };
  }

  // ---------------------------------------------------------------------------
  // Working hours and overlap
  // ---------------------------------------------------------------------------

  /**
   * Validates a working-hours range.
   * Returns { ok, overnight, message }.
   */
  function validateHours(start, end) {
    const s = parseTime(start);
    const e = parseTime(end);
    if (s === null || e === null) {
      return { ok: false, overnight: false, message: 'Enter both a start and an end time.' };
    }
    if (s === e) {
      return { ok: false, overnight: false, message: 'Start and end times cannot be the same.' };
    }
    if (e < s) {
      return { ok: true, overnight: true, message: 'Overnight shift: ends the next day.' };
    }
    return { ok: true, overnight: false, message: '' };
  }

  /** Sorts intervals and merges any that touch or overlap. */
  function mergeIntervals(intervals) {
    const sorted = intervals
      .filter((iv) => iv.end > iv.start)
      .slice()
      .sort((a, b) => a.start - b.start);
    const out = [];
    for (const iv of sorted) {
      const last = out[out.length - 1];
      if (last && iv.start <= last.end) {
        last.end = Math.max(last.end, iv.end);
      } else {
        out.push({ start: iv.start, end: iv.end });
      }
    }
    return out;
  }

  /**
   * The instants within [windowStart, windowEnd) when a location is working.
   * `start`/`end` are "HH:MM" wall-clock times in `timeZone`; an end earlier
   * than the start means the shift runs past midnight.
   */
  function workingIntervals({ timeZone, start, end }, windowStart, windowEnd) {
    const s = parseTime(start);
    const e = parseTime(end);
    if (s === null || e === null || s === e) return [];

    // Cover every local date that can touch the window, plus the day before
    // so overnight shifts that started yesterday are included.
    const first = addDays(getZonedParts(windowStart, timeZone), -1);
    const last = getZonedParts(windowEnd, timeZone);
    const lastKey = formatDateParts(last);

    const intervals = [];
    for (let d = first, guard = 0; guard < 10; d = addDays(d, 1), guard++) {
      const endDay = e > s ? d : addDays(d, 1);
      const ivStart = zonedTimeToUtc(d.year, d.month, d.day, Math.floor(s / 60), s % 60, timeZone);
      const ivEnd = zonedTimeToUtc(endDay.year, endDay.month, endDay.day, Math.floor(e / 60), e % 60, timeZone);
      const clipped = { start: Math.max(ivStart, windowStart), end: Math.min(ivEnd, windowEnd) };
      if (clipped.end > clipped.start) intervals.push(clipped);
      if (formatDateParts(d) === lastKey) break;
    }
    return mergeIntervals(intervals);
  }

  /** Intersection of two sorted, merged interval lists. */
  function intersect(a, b) {
    const out = [];
    let i = 0;
    let j = 0;
    while (i < a.length && j < b.length) {
      const start = Math.max(a[i].start, b[j].start);
      const end = Math.min(a[i].end, b[j].end);
      if (end > start) out.push({ start, end });
      if (a[i].end < b[j].end) i++;
      else j++;
    }
    return out;
  }

  /** Time ranges in the window when every location is working. */
  function findOverlap(locations, windowStart, windowEnd) {
    if (!locations.length) return [];
    return locations
      .map((loc) => workingIntervals(loc, windowStart, windowEnd))
      .reduce((acc, list) => intersect(acc, list));
  }

  /**
   * Suggests meeting start times inside the overlap ranges.
   * Starts are aligned to `stepMinutes` boundaries counted from `alignTo`
   * (usually the start of the timeline day), so they read as round times.
   * Picks round-robin across ranges so suggestions are spread out.
   */
  function suggestSlots(overlaps, durationMinutes, options) {
    const opts = options || {};
    const step = (opts.stepMinutes || 30) * MINUTE;
    const max = opts.max || 3;
    const alignTo = opts.alignTo || 0;
    const duration = durationMinutes * MINUTE;
    const spacing = Math.max(step, Math.ceil(duration / step) * step);

    const perRange = overlaps.map((iv) => {
      const starts = [];
      let t = alignTo + Math.ceil((iv.start - alignTo) / step) * step;
      for (; t + duration <= iv.end; t += spacing) starts.push(t);
      return starts;
    });

    const slots = [];
    for (let round = 0; slots.length < max; round++) {
      let added = false;
      for (const starts of perRange) {
        if (round < starts.length && slots.length < max) {
          slots.push({ start: starts[round], end: starts[round] + duration });
          added = true;
        }
      }
      if (!added) break;
    }
    return slots.sort((a, b) => a.start - b.start);
  }

  // ---------------------------------------------------------------------------
  // Formatting
  // ---------------------------------------------------------------------------

  const displayFormatters = new Map();

  function displayFormatter(timeZone, key, options) {
    const id = `${timeZone}|${key}`;
    let f = displayFormatters.get(id);
    if (!f) {
      f = new Intl.DateTimeFormat(undefined, Object.assign({ timeZone }, options));
      displayFormatters.set(id, f);
    }
    return f;
  }

  function formatTime(t, timeZone, withSeconds) {
    return displayFormatter(timeZone, withSeconds ? 'hms' : 'hm', {
      hour: 'numeric',
      minute: '2-digit',
      second: withSeconds ? '2-digit' : undefined,
    }).format(new Date(t));
  }

  function formatDate(t, timeZone) {
    return displayFormatter(timeZone, 'date', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(new Date(t));
  }

  /** Compact hour label such as "9a" or "14" depending on the user's locale. */
  function formatHourShort(t, timeZone) {
    const p = getZonedParts(t, timeZone);
    if (uses12Hour()) {
      const h = p.hour % 12 === 0 ? 12 : p.hour % 12;
      const suffix = p.hour < 12 ? 'a' : 'p';
      return p.minute ? `${h}:${pad(p.minute)}${suffix}` : `${h}${suffix}`;
    }
    return p.minute ? `${pad(p.hour)}:${pad(p.minute)}` : pad(p.hour);
  }

  let twelveHour = null;
  function uses12Hour() {
    if (twelveHour === null) {
      const opts = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions();
      twelveHour = opts.hour12 === true || opts.hourCycle === 'h12' || opts.hourCycle === 'h11';
    }
    return twelveHour;
  }

  /** "UTC+8", "UTC−4", "UTC+5:30". */
  function formatOffset(t, timeZone) {
    const offsetMin = Math.round(getOffset(t, timeZone) / MINUTE);
    if (offsetMin === 0) return 'UTC';
    const sign = offsetMin > 0 ? '+' : '\u2212';
    const abs = Math.abs(offsetMin);
    const h = Math.floor(abs / 60);
    const m = abs % 60;
    return `UTC${sign}${h}${m ? ':' + pad(m) : ''}`;
  }

  /** Short zone name from Intl, e.g. "EST", "GMT+8" (locale dependent). */
  function zoneAbbreviation(t, timeZone) {
    const part = displayFormatter(timeZone, 'abbr', { timeZoneName: 'short' })
      .formatToParts(new Date(t))
      .find((p) => p.type === 'timeZoneName');
    return part ? part.value : '';
  }

  /** "1 h 30 min", "45 min". */
  function formatDuration(ms) {
    const total = Math.round(ms / MINUTE);
    const h = Math.floor(total / 60);
    const m = total % 60;
    if (h && m) return `${h} h ${m} min`;
    if (h) return `${h} h`;
    return `${m} min`;
  }

  /**
   * Day difference between the calendar date of `t` in `timeZone` and the
   * calendar date `refDateStr` (used for "+1 day" badges).
   */
  function dayDifference(t, timeZone, refDateStr) {
    const a = getZonedParts(t, timeZone);
    const b = parseDate(refDateStr);
    if (!b) return 0;
    return Math.round(
      (Date.UTC(a.year, a.month - 1, a.day) - Date.UTC(b.year, b.month - 1, b.day)) / (24 * HOUR)
    );
  }

  const TZ = {
    MINUTE,
    HOUR,
    isValidTimeZone,
    getZonedParts,
    getOffset,
    zonedTimeToUtc,
    parseDate,
    parseTime,
    addDays,
    todayIn,
    dayBounds,
    validateHours,
    mergeIntervals,
    workingIntervals,
    intersect,
    findOverlap,
    suggestSlots,
    formatTime,
    formatDate,
    formatHourShort,
    formatOffset,
    zoneAbbreviation,
    formatDuration,
    dayDifference,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TZ;
  } else {
    root.TZ = TZ;
  }
})(typeof window !== 'undefined' ? window : globalThis);
