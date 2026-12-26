// One event, in a file every calendar app can open.
const two = n => String(n).padStart(2, '0');
const stamp = d => `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}T${two(d.getHours())}${two(d.getMinutes())}00`;
const safe = t => t.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
function fold(line) {
  // calendars want lines under 75 bytes
  const out = [];
  let part = '',
    size = 0;
  for (const c of line) {
    const n = new TextEncoder().encode(c).length;
    if (size + n > 73) {
      out.push(part);
      part = ' ';
      size = 1;
    }
    part += c;
    size += n;
  }
  return [...out, part].join('\r\n');
}
export function saveEvent({ title, text, minutes }) {
  // tomorrow at nine, where the visitor is
  const at = new Date();
  at.setDate(at.getDate() + 1);
  at.setHours(9, 0, 0, 0);
  const file = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//But Wait//EN',
    'BEGIN:VEVENT',
    `UID:${Date.now()}-${Math.random().toString(36).slice(2, 8)}@butwait`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART:${stamp(at)}`,
    `DTEND:${stamp(new Date(+at + minutes * 60000))}`,
    fold(`SUMMARY:${safe(title)}`),
    fold(`DESCRIPTION:${safe(text)}`),
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:But Wait',
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([file], { type: 'text/calendar' }));
  a.download = 'but-wait.ics';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
