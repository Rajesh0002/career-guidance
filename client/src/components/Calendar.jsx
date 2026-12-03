import React, { useState } from 'react';

const pad = (n) => String(n).padStart(2, '0');
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Month calendar where several days can be picked.
// selected: array of "YYYY-MM-DD"; holidays: { "YYYY-MM-DD": label }; today: "YYYY-MM-DD" (IST)
// pickHolidays: holidays can be selected (to remove them); otherwise they are disabled.
export default function Calendar({ selected, onChange, holidays = {}, today, pickHolidays = false }) {
  const [cur, setCur] = useState(() => {
    const [y, m] = today.split('-').map(Number);
    return { y, m: m - 1 };
  });

  const firstDow = new Date(Date.UTC(cur.y, cur.m, 1)).getUTCDay();
  const count = new Date(Date.UTC(cur.y, cur.m + 1, 0)).getUTCDate();
  const keyOf = (d) => `${cur.y}-${pad(cur.m + 1)}-${pad(d)}`;
  const title = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(cur.y, cur.m, 1)));

  const shift = (n) => {
    const d = new Date(Date.UTC(cur.y, cur.m + n, 1));
    setCur({ y: d.getUTCFullYear(), m: d.getUTCMonth() });
  };

  const usable = (k) => k >= today && (pickHolidays || !holidays[k]);
  const monthKeys = Array.from({ length: count }, (_, i) => keyOf(i + 1));
  const weekdayKeys = monthKeys.filter((k) => {
    const dow = new Date(`${k}T12:00:00Z`).getUTCDay();
    return dow >= 1 && dow <= 5;
  });

  const toggle = (k) => onChange(selected.includes(k) ? selected.filter((x) => x !== k) : [...selected, k]);
  const merge = (keys) => onChange([...new Set([...selected, ...keys.filter(usable)])]);

  const cells = [];
  for (let i = 0; i < firstDow; i++) cells.push(<span key={'b' + i} />);
  for (let d = 1; d <= count; d++) {
    const k = keyOf(d);
    const isHol = !!holidays[k];
    const isSel = selected.includes(k);
    const off = !usable(k);
    cells.push(
      <button
        type="button"
        key={k}
        className={'cal-d' + (isSel ? ' sel' : '') + (isHol ? ' hol' : '') + (k === today ? ' today' : '')}
        disabled={off}
        aria-pressed={isSel}
        aria-label={`${k}${isHol ? ', holiday: ' + holidays[k] : ''}`}
        title={isHol ? holidays[k] : undefined}
        onClick={() => toggle(k)}
      >
        {d}
      </button>
    );
  }

  return (
    <div className="cal">
      <div className="cal-head">
        <button type="button" className="btn sm ghost" style={{ color: 'var(--fg)' }} onClick={() => shift(-1)} aria-label="Previous month">‹</button>
        <strong>{title}</strong>
        <button type="button" className="btn sm ghost" style={{ color: 'var(--fg)' }} onClick={() => shift(1)} aria-label="Next month">›</button>
      </div>
      <div className="cal-grid cal-week" aria-hidden="true">{WEEK.map((w) => <span key={w}>{w}</span>)}</div>
      <div className="cal-grid">{cells}</div>
      <div className="cal-legend">
        <span><i className="lg sel" /> Selected</span>
        <span><i className="lg hol" /> Holiday</span>
        <span><i className="lg today" /> Today</span>
      </div>
      <div className="cal-tools">
        <button type="button" className="btn sm ghost" style={{ color: 'var(--fg)' }} onClick={() => merge(weekdayKeys)}>Mon to Fri this month</button>
        <button type="button" className="btn sm ghost" style={{ color: 'var(--fg)' }} onClick={() => merge(monthKeys)}>Whole month</button>
        <button type="button" className="btn sm ghost" style={{ color: 'var(--fg)' }} onClick={() => onChange([])}>Clear ({selected.length})</button>
      </div>
    </div>
  );
}
