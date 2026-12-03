import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { fmtDate, fmtDay, fmtTime, istDay, rupees, t12, initials } from '../util.js';
import { avatarStyle } from './Home.jsx';

export default function Slots() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [counsellors, setCounsellors] = useState([]);
  const [cid, setCid] = useState(null);
  const [slots, setSlots] = useState([]);
  const [day, setDay] = useState(null);
  const [settings, setSettings] = useState(null);
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/public/holidays').then(setHolidays).catch(() => {});
    Promise.all([api('/public/counsellors'), api('/public/settings')])
      .then(([c, s]) => {
        setCounsellors(c);
        setSettings(s);
        const wanted = c.find((x) => x._id === params.get('c'));
        if (c[0]) setCid((wanted || c[0])._id);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!cid) return;
    setSlots([]);
    api('/public/slots?counsellor=' + cid)
      .then((s) => {
        setSlots(s);
        setDay(s[0] ? istDay(s[0].start) : null);
      })
      .catch((e) => setError(e.message));
  }, [cid]);

  const days = useMemo(() => [...new Set(slots.map((s) => istDay(s.start)))], [slots]);
  const list = slots.filter((s) => istDay(s.start) === day);
  const counsellor = counsellors.find((c) => c._id === cid);

  // Lunch break row goes before the first slot that starts at or after lunch.
  const lunchIdx = settings ? list.findIndex((s) => fmtMin(s.start) >= toMin(settings.lunchFrom)) : -1;

  return (
    <div className="wrap view">
      <div className="head">
        <div>
          <h2>Available slots</h2>
          <p className="sub">{settings?.durationMin}-minute one-to-one sessions. Pick a time to continue.</p>
        </div>
      </div>
      {error && <div className="err" role="alert">{error}</div>}
      {loading && <p className="note">Loading…</p>}

      <div className="days" role="group" aria-label="Counsellor">
        {counsellors.map((c, i) => (
          <button key={c._id} className="chip who-chip" aria-pressed={cid === c._id} onClick={() => setCid(c._id)}>
            <span className="mini-av" style={avatarStyle(i)}>{initials(c.name)}</span>
            <span>{c.name}<small>{c.topic}</small></span>
          </button>
        ))}
      </div>

      {days.length > 0 && (
        <div className="days" role="group" aria-label="Day">
          {days.map((d) => {
            const first = slots.find((s) => istDay(s.start) === d).start;
            return (
              <button key={d} className="chip" aria-pressed={day === d} onClick={() => setDay(d)}>
                {fmtDay(first)}<small>{fmtDate(first)}</small>
              </button>
            );
          })}
        </div>
      )}

      {holidays.length > 0 && (
        <p className="note" style={{ marginBottom: 12 }}>
          No sessions on: {holidays.slice(0, 6).map((h) => `${fmtDate(h.date + 'T12:00:00+05:30')} (${h.label})`).join(', ')}
        </p>
      )}
      <div className="slots">
        {list.map((s, i) => (
          <React.Fragment key={s._id}>
            {i === lunchIdx && (
              <div className="card slot lunch">
                <span className="t">Lunch break</span>
                <span className="note">{t12(settings.lunchFrom)} to {t12(settings.lunchTo)} · no sessions</span>
              </div>
            )}
            <div className="card slot" style={{ animationDelay: i * 70 + 'ms' }}>
              <span className="t">{fmtTime(s.start)}</span>
              <span className="note">{s.durationMin} min · {fmtDate(s.start)}</span>
              <div className="row">
                <span className="price">{rupees(s.price)}</span>
                <button className="btn sm" onClick={() => nav('/book/' + s._id, { state: { slot: s, counsellor } })}>Book</button>
              </div>
            </div>
          </React.Fragment>
        ))}
      </div>
      {!loading && cid && slots.length === 0 && <p className="note">No open slots for this counsellor right now. Please check again soon.</p>}
    </div>
  );
}

const toMin = (t) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
// minutes since midnight in IST
const fmtMin = (d) => {
  const t = new Date(new Date(d).getTime() + 330 * 60000);
  return t.getUTCHours() * 60 + t.getUTCMinutes();
};
