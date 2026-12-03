const Slot = require('../models/Slot');
const Setting = require('../models/Setting');
const Holiday = require('../models/Holiday');
const { fromIST, hhmmToMin } = require('./time');

function bad(message) {
  const e = new Error(message);
  e.status = 400;
  return e;
}

// Create many slots for the given counsellor ids. Send either `dates` (days picked on the
// calendar) or fromDate + toDate + days (weekday numbers). Holidays, the lunch break,
// past times and clashes with existing slots are skipped.
async function createSlots({ ids, dates, fromDate, toDate, days, startTime, endTime, price }) {
  const dateRe = /^\d{4}-\d{2}-\d{2}$/;
  const timeRe = /^\d{2}:\d{2}$/;
  if (!timeRe.test(startTime || '') || !timeRe.test(endTime || '')) throw bad('Start and end time are required');

  let dateList;
  if (Array.isArray(dates)) {
    dateList = [...new Set(dates)].filter((d) => dateRe.test(d)).sort();
    if (!dateList.length) throw bad('Pick at least one date on the calendar');
    if (dateList.length > 124) throw bad('Choose up to 124 days at a time');
  } else {
    if (!dateRe.test(fromDate || '') || !dateRe.test(toDate || '')) throw bad('Dates are required');
    if (!Array.isArray(days) || !days.length) throw bad('Pick at least one weekday');
    const from = new Date(`${fromDate}T12:00:00Z`);
    const span = Math.round((new Date(`${toDate}T12:00:00Z`) - from) / 86400000);
    if (Number.isNaN(span) || span < 0 || span > 62) throw bad('Choose a date range of up to 62 days');
    dateList = [];
    for (let i = 0; i <= span; i++) {
      const d = new Date(from.getTime() + i * 86400000);
      if (days.includes(d.getUTCDay())) dateList.push(d.toISOString().slice(0, 10));
    }
  }

  const s = await Setting.get();
  const startMin = hhmmToMin(startTime);
  const endMin = hhmmToMin(endTime);
  if (endMin - startMin < s.durationMin) throw bad(`Working hours must be at least ${s.durationMin} minutes long`);
  const cost = price === undefined || price === '' || price === null ? s.defaultPrice : Number(price);

  // Start times in a day, jumping over the lunch break.
  const lunchFrom = hhmmToMin(s.lunchFrom);
  const lunchTo = hhmmToMin(s.lunchTo);
  const times = [];
  for (let t = startMin; t + s.durationMin <= endMin; ) {
    if (t < lunchTo && t + s.durationMin > lunchFrom) {
      t = lunchTo;
      continue;
    }
    times.push(t);
    t += s.durationMin;
  }

  const holidays = new Set((await Holiday.find({ date: { $in: dateList } }).select('date')).map((h) => h.date));
  const pad = (n) => String(n).padStart(2, '0');
  const now = new Date();
  const dur = s.durationMin * 60000;
  const rangeStart = fromIST(dateList[0], '00:00');
  const rangeEnd = new Date(fromIST(dateList[dateList.length - 1], '00:00').getTime() + 86400000);
  let created = 0;
  let skipped = 0;
  const holidayDays = dateList.filter((d) => holidays.has(d)).length;

  for (const id of ids) {
    const taken = (await Slot.find({ counsellor: id, start: { $gte: new Date(rangeStart - dur), $lt: rangeEnd } }).select('start durationMin')).map(
      (x) => [x.start.getTime(), x.start.getTime() + x.durationMin * 60000]
    );
    const docs = [];
    for (const dateStr of dateList) {
      if (holidays.has(dateStr)) continue;
      for (const t of times) {
        const start = fromIST(dateStr, `${pad(Math.floor(t / 60))}:${pad(t % 60)}`);
        const a = start.getTime();
        const b = a + dur;
        if (start <= now || taken.some(([x, y]) => a < y && b > x)) {
          skipped++;
          continue;
        }
        taken.push([a, b]);
        docs.push({ counsellor: id, start, durationMin: s.durationMin, price: cost });
      }
    }
    if (docs.length) {
      await Slot.insertMany(docs, { ordered: false });
      created += docs.length;
    }
  }
  return { created, skipped, holidayDays };
}

module.exports = { createSlots };
