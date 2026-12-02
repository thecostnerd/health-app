// Reminders → calendar file (.ics). Each reminder becomes a repeating event with an alert at its time, in the
// phone's local time (no time zone, so it rings at 08:00 wherever the phone is). Works on iPhone and Android
// with no server at all, which makes it the most dependable option for medication.

const DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];       // reminders store days Monday-first
const esc = (s: string) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
/** Lines over 75 octets are folded (RFC 5545 §3.1). */
function fold(line: string) {
  const bytes = new TextEncoder().encode(line); if (bytes.length <= 75) return line;
  const out: string[] = []; let cur = '', n = 0, first = true;
  for (const ch of Array.from(line)) {
    const b = new TextEncoder().encode(ch).length, limit = first ? 75 : 74;
    if (n + b > limit) { out.push(cur); cur = ''; n = 0; first = false; }
    cur += ch; n += b;
  }
  out.push(cur); return out.join('\r\n ');
}
const ymd = (d: string) => d.replace(/-/g, '');
function addDays(d: string, n: number) { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
const dow = (d: string) => (new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7;     // 0 = Monday

export function buildICS(rows: any[], today: string, now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Personal health app//Reminders//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Health reminders'];
  for (const r of rows) {
    if (!r || r.deleted || !r.enabled || !/^\d\d:\d\d/.test(String(r.time))) continue;
    const days = String(r.days || '1111111').padStart(7, '0'); if (!days.includes('1')) continue;
    if (r.end && String(r.end) < today) continue;
    let start = String(r.start || today); if (start < today) start = today;
    for (let i = 0; i < 7 && days[dow(start)] !== '1'; i++) start = addDays(start, 1);   // first day it actually rings
    if (r.end && start > String(r.end)) continue;
    const hm = String(r.time).slice(0, 5).replace(':', '');
    const by = DAYS.filter((_, i) => days[i] === '1');
    const rule = by.length === 7 ? 'FREQ=DAILY' : 'FREQ=WEEKLY;BYDAY=' + by.join(',');
    lines.push('BEGIN:VEVENT', 'UID:' + esc(r.id) + '@health-app', 'DTSTAMP:' + stamp, 'DTSTART:' + ymd(start) + 'T' + hm + '00', 'DURATION:PT5M',
      'RRULE:' + rule + (r.end ? ';UNTIL=' + ymd(String(r.end)) + 'T235959' : ''), 'SUMMARY:' + esc(r.title), 'DESCRIPTION:' + esc('Reminder from your health app'),
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(r.title), 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
