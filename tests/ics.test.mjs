import { test } from 'node:test';
import assert from 'node:assert/strict';
const { buildICS } = await import('../app/public/js/ics.js');
const now = new Date('2026-12-02T01:00:00Z');
test('reminders become repeating calendar events with an alert, in local time', () => {
  const ics = buildICS([
    { id: 'r1', title: 'Vitamin D, with breakfast', time: '08:00', days: '1111100', start: '2026-11-01', end: '', enabled: true },
    { id: 'r2', title: 'Weigh-in', time: '07:30', days: '0000010', start: '2026-12-02', end: '2027-01-31', enabled: true },
    { id: 'r3', title: 'Water', time: '10:00', days: '1111111', start: '2026-12-01', end: '', enabled: true },
    { id: 'off', title: 'Off', time: '09:00', days: '1111111', enabled: false },
    { id: 'old', title: 'Ended', time: '09:00', days: '1111111', start: '2026-01-01', end: '2026-11-30', enabled: true },
  ], '2026-12-02', now);
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/); assert.match(ics, /END:VCALENDAR\r\n$/);
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 3);
  assert.match(ics, /UID:r1@health-app\r\nDTSTAMP:20261202T010000Z\r\nDTSTART:20261202T080000\r\nDURATION:PT5M\r\nRRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR\r\nSUMMARY:Vitamin D\\, with breakfast/);
  assert.match(ics, /DTSTART:20261205T073000\r\nDURATION:PT5M\r\nRRULE:FREQ=WEEKLY;BYDAY=SA;UNTIL=20270131T235959/);   // first Saturday
  assert.match(ics, /RRULE:FREQ=DAILY\r\n/);
  assert.match(ics, /BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:Vitamin D\\, with breakfast\r\nTRIGGER:PT0M\r\nEND:VALARM/);
  assert.ok(!/Ended|SUMMARY:Off/.test(ics));
  for (const line of ics.split('\r\n')) assert.ok(new TextEncoder().encode(line).length <= 75, line);
});
test('long titles are folded, not cut', () => {
  const t = 'Take the blood pressure tablet with a full glass of water before breakfast, every day';
  const ics = buildICS([{ id: 'x', title: t, time: '06:00', days: '1111111', enabled: true }], '2026-12-02', now);
  assert.ok(ics.replace(/\r\n /g, '').includes('SUMMARY:' + t.replace(/,/g, '\\,')));
});
