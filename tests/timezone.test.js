/**
 * Tests for js/timezone.js. Run with:  node --test tests/
 * Uses only Node's built-in test runner (Node 18+), no dependencies.
 */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const TZ = require('../js/timezone.js');

const H = TZ.HOUR;
const iso = (t) => new Date(t).toISOString();

test('wall time to UTC uses the right offset in winter and summer', () => {
  // New York: EST (UTC-5) in January, EDT (UTC-4) in July.
  assert.equal(iso(TZ.zonedTimeToUtc(2026, 1, 15, 9, 0, 'America/New_York')), '2026-01-15T14:00:00.000Z');
  assert.equal(iso(TZ.zonedTimeToUtc(2026, 7, 15, 9, 0, 'America/New_York')), '2026-07-15T13:00:00.000Z');
  // Manila has no DST: always UTC+8.
  assert.equal(iso(TZ.zonedTimeToUtc(2026, 7, 15, 9, 0, 'Asia/Manila')), '2026-07-15T01:00:00.000Z');
  // Half-hour and 45-minute offsets.
  assert.equal(iso(TZ.zonedTimeToUtc(2026, 3, 1, 9, 0, 'Asia/Kolkata')), '2026-03-01T03:30:00.000Z');
  assert.equal(iso(TZ.zonedTimeToUtc(2026, 3, 1, 9, 0, 'Asia/Kathmandu')), '2026-03-01T03:15:00.000Z');
});

test('non-existent wall time in a spring-forward gap moves forward', () => {
  // 2026-03-08 02:30 does not exist in New York (clocks jump 02:00 -> 03:00).
  const t = TZ.zonedTimeToUtc(2026, 3, 8, 2, 30, 'America/New_York');
  assert.equal(iso(t), '2026-03-08T07:30:00.000Z'); // 03:30 EDT
  // Berlin, 2026-03-29 02:30 does not exist either.
  const b = TZ.zonedTimeToUtc(2026, 3, 29, 2, 30, 'Europe/Berlin');
  assert.equal(iso(b), '2026-03-29T01:30:00.000Z'); // 03:30 CEST
});

test('ambiguous wall time on a fall-back day resolves to the first occurrence', () => {
  // 2026-11-01 01:30 happens twice in New York; first is EDT (UTC-4).
  assert.equal(iso(TZ.zonedTimeToUtc(2026, 11, 1, 1, 30, 'America/New_York')), '2026-11-01T05:30:00.000Z');
});

test('day bounds are 23 / 25 hours long on DST transition days', () => {
  const spring = TZ.dayBounds('2026-03-08', 'America/New_York');
  assert.equal(spring.end - spring.start, 23 * H);
  const fall = TZ.dayBounds('2026-11-01', 'America/New_York');
  assert.equal(fall.end - fall.start, 25 * H);
  const normal = TZ.dayBounds('2026-12-27', 'Asia/Manila');
  assert.equal(normal.end - normal.start, 24 * H);
  assert.equal(iso(normal.start), '2026-12-26T16:00:00.000Z');
});

test('working intervals are clipped to the window and handle overnight shifts', () => {
  const day = TZ.dayBounds('2026-12-27', 'UTC');
  const ny = TZ.workingIntervals({ timeZone: 'America/New_York', start: '09:00', end: '17:00' }, day.start, day.end);
  assert.deepEqual(ny.map((iv) => [iso(iv.start), iso(iv.end)]), [
    ['2026-12-27T14:00:00.000Z', '2026-12-27T22:00:00.000Z'],
  ]);

  // A 22:00-06:00 night shift in UTC covers 00:00-06:00 and 22:00-24:00 of the day.
  const night = TZ.workingIntervals({ timeZone: 'UTC', start: '22:00', end: '06:00' }, day.start, day.end);
  assert.deepEqual(night.map((iv) => [iso(iv.start), iso(iv.end)]), [
    ['2026-12-27T00:00:00.000Z', '2026-12-27T06:00:00.000Z'],
    ['2026-12-27T22:00:00.000Z', '2026-12-28T00:00:00.000Z'],
  ]);
});

test('overlap across three cities (Manila, Tokyo, Sydney in December)', () => {
  const day = TZ.dayBounds('2026-12-28', 'Asia/Manila');
  const cities = [
    { timeZone: 'Asia/Manila', start: '09:00', end: '17:00' }, // 01:00-09:00Z
    { timeZone: 'Asia/Tokyo', start: '09:00', end: '17:00' }, // 00:00-08:00Z
    { timeZone: 'Australia/Sydney', start: '09:00', end: '17:00' }, // 22:00-06:00Z (AEDT, UTC+11)
  ];
  const overlap = TZ.findOverlap(cities, day.start, day.end);
  assert.deepEqual(overlap.map((iv) => [iso(iv.start), iso(iv.end)]), [
    ['2026-12-28T01:00:00.000Z', '2026-12-28T06:00:00.000Z'],
  ]);
});

test('no overlap when working hours never meet (Manila and New York, 9-5)', () => {
  const day = TZ.dayBounds('2026-12-28', 'Asia/Manila');
  const overlap = TZ.findOverlap(
    [
      { timeZone: 'Asia/Manila', start: '09:00', end: '17:00' },
      { timeZone: 'America/New_York', start: '09:00', end: '17:00' },
    ],
    day.start,
    day.end
  );
  assert.deepEqual(overlap, []);
});

test('overlap shifts by an hour when one city changes to daylight time', () => {
  // London and New York both 09:00-17:00. In the weeks when the US has
  // switched to DST but the UK has not (mid March), the overlap is 4 h
  // instead of the usual 3 h.
  const cities = [
    { timeZone: 'Europe/London', start: '09:00', end: '17:00' },
    { timeZone: 'America/New_York', start: '09:00', end: '17:00' },
  ];
  const len = (date) => {
    const day = TZ.dayBounds(date, 'UTC');
    return TZ.findOverlap(cities, day.start, day.end).reduce((s, iv) => s + iv.end - iv.start, 0);
  };
  assert.equal(len('2026-02-10'), 3 * H);
  assert.equal(len('2026-03-16'), 4 * H);
  assert.equal(len('2026-06-10'), 3 * H);
});

test('suggested slots fit inside the overlap and are spread out', () => {
  const day = TZ.dayBounds('2026-12-28', 'UTC');
  const overlaps = [{ start: day.start + 13 * H + 15 * 60000, end: day.start + 16 * H }];
  const slots = TZ.suggestSlots(overlaps, 60, { alignTo: day.start, max: 3 });
  assert.deepEqual(slots.map((s) => iso(s.start)), ['2026-12-28T13:30:00.000Z', '2026-12-28T14:30:00.000Z']);
  for (const s of slots) {
    assert.ok(s.start >= overlaps[0].start && s.end <= overlaps[0].end);
  }
  // Overlap shorter than the meeting: no slot.
  assert.deepEqual(TZ.suggestSlots([{ start: day.start, end: day.start + 40 * 60000 }], 60, { alignTo: day.start }), []);
});

test('validation of working-hour ranges', () => {
  assert.equal(TZ.validateHours('09:00', '17:00').ok, true);
  assert.equal(TZ.validateHours('22:00', '06:00').overnight, true);
  assert.equal(TZ.validateHours('09:00', '09:00').ok, false);
  assert.equal(TZ.validateHours('', '17:00').ok, false);
  assert.equal(TZ.validateHours('25:00', '17:00').ok, false);
});

test('offset labels and time-zone validation', () => {
  const jan = Date.UTC(2026, 0, 15);
  assert.equal(TZ.formatOffset(jan, 'Asia/Manila'), 'UTC+8');
  assert.equal(TZ.formatOffset(jan, 'Asia/Kolkata'), 'UTC+5:30');
  assert.equal(TZ.formatOffset(jan, 'America/New_York'), 'UTC\u22125');
  assert.equal(TZ.formatOffset(jan, 'UTC'), 'UTC');
  assert.equal(TZ.isValidTimeZone('Europe/Paris'), true);
  assert.equal(TZ.isValidTimeZone('Mars/Olympus_Mons'), false);
});
