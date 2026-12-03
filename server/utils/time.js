// All session times are entered and shown in Indian Standard Time (UTC+05:30).
const IST_OFFSET_MIN = 330;

// "2026-11-02" + "10:00" -> Date
function fromIST(date, time) {
  return new Date(`${date}T${time}:00+05:30`);
}

// minutes since midnight in IST for a Date
function istMinutes(d) {
  const t = new Date(d.getTime() + IST_OFFSET_MIN * 60000);
  return t.getUTCHours() * 60 + t.getUTCMinutes();
}

function hhmmToMin(s) {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + m;
}

// true if [start, start+duration) overlaps the daily lunch break
function overlapsLunch(start, durationMin, lunchFrom, lunchTo) {
  const s = istMinutes(start);
  return s < hhmmToMin(lunchTo) && s + durationMin > hhmmToMin(lunchFrom);
}

// IST calendar date of a Date, "YYYY-MM-DD"
function istDate(d) {
  return new Date(d.getTime() + IST_OFFSET_MIN * 60000).toISOString().slice(0, 10);
}

function formatIST(d) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

module.exports = { fromIST, istMinutes, istDate, hhmmToMin, overlapsLunch, formatIST };
