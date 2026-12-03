const IST = 'Asia/Kolkata';

export const fmtDate = (d) =>
  new Intl.DateTimeFormat('en-IN', { timeZone: IST, day: 'numeric', month: 'short' }).format(new Date(d));
export const fmtDay = (d) =>
  new Intl.DateTimeFormat('en-IN', { timeZone: IST, weekday: 'short' }).format(new Date(d));
export const fmtTime = (d) =>
  new Intl.DateTimeFormat('en-IN', { timeZone: IST, hour: '2-digit', minute: '2-digit', hour12: true })
    .format(new Date(d))
    .toUpperCase();
export const fmtFull = (d) => `${fmtDate(d)} ${new Date(d).getFullYear()} · ${fmtTime(d)}`;

// "2026-11-02" in IST, used to group slots by day
export const istDay = (d) => new Date(new Date(d).getTime() + 330 * 60000).toISOString().slice(0, 10);

export const initials = (n) =>
  n
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

export const rupees = (n) => '₹' + Number(n).toLocaleString('en-IN');

// "13:00" -> "1:00 PM"
export const t12 = (t) => {
  const [h, m] = t.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};
