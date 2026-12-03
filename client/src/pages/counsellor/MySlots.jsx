import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import Calendar from '../../components/Calendar.jsx';
import { fmtDate, fmtTime, rupees } from '../../util.js';

const todayIST = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);

export default function MySlots() {
  const { say } = useAuth();
  const [slots, setSlots] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [sel, setSel] = useState([]);
  const [times, setTimes] = useState({ startTime: '10:00', endTime: '17:00' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const today = todayIST();
  const holMap = Object.fromEntries(holidays.map((h) => [h.date, h.label]));

  const load = useCallback(() => api('/counsellor/slots').then(setSlots).catch((e) => setError(e.message)), []);
  useEffect(() => {
    load();
    api('/counsellor/holidays').then(setHolidays).catch(() => {});
  }, [load]);

  async function create(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const r = await api('/counsellor/slots/bulk', { method: 'POST', body: { dates: sel, ...times } });
      say(`${r.created} slot${r.created === 1 ? '' : 's'} created` + (r.holidayDays ? `. ${r.holidayDays} holiday day(s) skipped` : '') + (r.skipped ? `. ${r.skipped} already existed or were in the past` : ''));
      setSel([]);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function del(id) {
    setError('');
    try {
      await api('/counsellor/slots/' + id, { method: 'DELETE' });
      say('Slot deleted');
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="wrap view">
      <div className="head"><h2>My slots</h2></div>
      {error && <div className="err" role="alert">{error}</div>}

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="cal-layout">
          <Calendar selected={sel} onChange={setSel} holidays={holMap} today={today} />
          <form onSubmit={create} className="cal-side">
            <h3>Add slots on {sel.length ? `${sel.length} selected day${sel.length > 1 ? 's' : ''}` : 'the days you pick'}</h3>
            <p className="note" style={{ margin: '4px 0 14px' }}>Click the days you are available, then set your working hours. Holidays, the lunch break and existing slots are skipped. Prices are set by the admin.</p>
            <div className="two">
              <div><label htmlFor="ms">Day starts</label><input id="ms" type="time" value={times.startTime} onChange={(e) => setTimes({ ...times, startTime: e.target.value })} required /></div>
              <div><label htmlFor="me">Day ends</label><input id="me" type="time" value={times.endTime} onChange={(e) => setTimes({ ...times, endTime: e.target.value })} required /></div>
            </div>
            <button className="btn" type="submit" disabled={busy || !sel.length}>{busy ? 'Creating…' : `Create slots${sel.length ? ` for ${sel.length} day${sel.length > 1 ? 's' : ''}` : ''}`}</button>
          </form>
        </div>
      </div>

      <div className="card tw">
        <table>
          <thead><tr><th>Date</th><th>Time</th><th>Price</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {slots.length === 0 && <tr><td colSpan="5" className="note">No upcoming slots. Pick days on the calendar above.</td></tr>}
            {slots.map((s) => (
              <tr key={s._id}>
                <td>{fmtDate(s.start)}</td><td>{fmtTime(s.start)}</td><td>{rupees(s.price)}</td>
                <td>{s.status === 'open' ? <span className="pill ok">Open</span> : s.status === 'held' ? <span className="pill warn">Payment in progress</span> : <span className="pill bad">Booked</span>}</td>
                <td>{s.status === 'open' && <button className="btn danger sm" onClick={() => del(s._id)}>Delete</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
