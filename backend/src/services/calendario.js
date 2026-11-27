// Mejora 3 (nivel A, sin credenciales): liga de plantilla de Google Calendar y
// archivo iCalendar (.ics) generado a mano. Todas las fechas van en UTC.
const utc = (d) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

function ligaGoogleCalendar({ titulo, inicio, fin, detalles = '' }) {
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: titulo,
    dates: `${utc(inicio)}/${utc(fin)}`,
    details: detalles,
  });
  return `https://calendar.google.com/calendar/render?${p}`;
}

// RFC 5545: escapar \ ; , y saltos de línea.
const esc = (t) => String(t).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

function generarICS({
  uid, titulo, inicio, fin, detalles = '', ahora = new Date(),
}) {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//IUHN//Citas//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${utc(ahora)}`,
    `DTSTART:${utc(inicio)}`,
    `DTEND:${utc(fin)}`,
    `SUMMARY:${esc(titulo)}`,
    `DESCRIPTION:${esc(detalles)}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

module.exports = { ligaGoogleCalendar, generarICS, utc };
