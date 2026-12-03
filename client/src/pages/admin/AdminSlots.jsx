import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import Calendar from '../../components/Calendar.jsx';
import { fmtDate, fmtTime, rupees } from '../../util.js';

const todayIST = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const nice = (k) => fmtDate(`${k}T12:00:00+05:30`);

export default function AdminSlots() {
  const { say } = useAuth();
  const [counsellors, setCounsellors] = useState([]);
  const [slots, setSlots] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [settings, setSettings] = useState(null);
  const [mode, setMode] = useState('create'); // create | holiday
  const [sel, setSel] = useState([]);
  const [make, setMake] = useState({ counsellor: 'all', startTime: '10:00', endTime: '17:00', price: '' });
  const [hLabel, setHLabel] = useState('');
  const [one, setOne] = useState({ counsellor: '', date: '', time: '10:00', price: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const today = todayIST();

  const holMap = Object.fromEntries(holidays.map((h) => [h.date, h.label]));

  const loadSlots = useCallback(() => api('/admin/slots').then(setSlots).catch((e) => setError(e.message)), []);
  const loadHolidays = useCallback(() => api('/admin/holidays').then(setHolidays).catch((e) => setError(e.message)), []);

  useEffect(() => {
    Promise.all([api('/admin/counsellors'), api('/admin/settings')]).then(([c, s]) => {
      setCounsellors(c);
      setSettings(s);
      setOne((x) => ({ ...x, counsellor: c[0]?._id || '', price: s.defaultPrice }));
    });
    loadSlots();
    loadHolidays();
  }, [loadSlots, loadHolidays]);

  async function run(fn) {
    setError('');
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const createSlots = (e) => {
    e.preventDefault();
    run(async () => {
      const r = await api('/admin/slots/bulk', {
        method: 'POST',
        body: { counsellors: make.counsellor, dates: sel, startTime: make.startTime, endTime: make.endTime, price: make.price },
      });
      say(`${r.created} slot${r.created === 1 ? '' : 's'} created` + (r.holidayDays ? `. ${r.holidayDays} holiday day(s) skipped` : '') + (r.skipped ? `. ${r.skipped} already existed or were in the past` : ''));
      setSel([]);
      loadSlots();
    });
  };

  const markHoliday = () =>
    run(async () => {
      const r = await api('/admin/holidays', { method: 'POST', body: { dates: sel, label: hLabel } });
      say(`${r.added} holiday${r.added === 1 ? '' : 's'} marked. ${r.removedSlots} open slot(s) removed` + (r.bookedKept ? `. ${r.bookedKept} booked slot(s) kept: cancel them in Bookings` : ''));
      setSel([]);
      setHLabel('');
      loadHolidays();
      loadSlots();
    });

  const removeHolidays = () =>
    run(async () => {
      const dates = sel.filter((d) => holMap[d]);
      for (const d of dates) await api('/admin/holidays/' + d, { method: 'DELETE' });
      say(`${dates.length} holiday${dates.length === 1 ? '' : 's'} removed. Add slots again for those days.`);
      setSel([]);
      loadHolidays();
    });

  const addOne = (e) => {
    e.preventDefault();
    run(async () => {
      await api('/admin/slots', { method: 'POST', body: one });
      say('Slot added');
      loadSlots();
    });
  };

  const del = (id) =>
    run(async () => {
      await api('/admin/slots/' + id, { method: 'DELETE' });
      say('Slot deleted');
      loadSlots();
    });

  const setM = (k) => (e) => setMake({ ...make, [k]: e.target.value });
  const setO = (k) => (e) => setOne({ ...one, [k]: e.target.value });
  const selHolidays = sel.filter((d) => holMap[d]).length;

  return (
    <div className="wrap view">
      <div className="head"><h2>Slots and holidays</h2></div>
      {error && <div className="err" role="alert">{error}</div>}

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="seg" role="group" aria-label="What to do with the selected days">
          <button type="button" aria-pressed={mode === 'create'} onClick={() => { setMode('create'); setSel([]); }}>Create slots</button>
          <button type="button" aria-pressed={mode === 'holiday'} onClick={() => { setMode('holiday'); setSel([]); }}>Holidays</button>
        </div>

        <div className="cal-layout">
          <Calendar selected={sel} onChange={setSel} holidays={holMap} today={today} pickHolidays={mode === 'holiday'} />

          {mode === 'create' ? (
            <form onSubmit={createSlots} className="cal-side">
              <h3>Create slots on {sel.length ? `${sel.length} selected day${sel.length > 1 ? 's' : ''}` : 'the days you pick'}</h3>
              <p className="note" style={{ margin: '4px 0 14px' }}>Click days on the calendar. Holidays, the lunch break, past times and existing slots are skipped.</p>
              <label htmlFor="mc">Counsellor</label>
              <select id="mc" value={make.counsellor} onChange={setM('counsellor')}>
                <option value="all">All counsellors</option>
                {counsellors.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
              <div className="two">
                <div><label htmlFor="ms">Day starts</label><input id="ms" type="time" value={make.startTime} onChange={setM('startTime')} required /></div>
                <div><label htmlFor="me">Day ends</label><input id="me" type="time" value={make.endTime} onChange={setM('endTime')} required /></div>
              </div>
              <label htmlFor="mp">Price (₹)</label>
              <input id="mp" type="number" min="0" placeholder={settings ? `${settings.defaultPrice} (default)` : ''} value={make.price} onChange={setM('price')} />
              <button className="btn" type="submit" disabled={busy || !sel.length}>{busy ? 'Creating…' : `Create slots${sel.length ? ` for ${sel.length} day${sel.length > 1 ? 's' : ''}` : ''}`}</button>
            </form>
          ) : (
            <div className="cal-side">
              <h3>Holidays</h3>
              <p className="note" style={{ margin: '4px 0 14px' }}>Pick days, name them (for example Diwali), then mark. Open slots on those days are removed and no new ones can be added.</p>
              <label htmlFor="hl">Holiday name</label>
              <input id="hl" value={hLabel} onChange={(e) => setHLabel(e.target.value)} placeholder="Diwali" />
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button className="btn" type="button" disabled={busy || !sel.length} onClick={markHoliday}>Mark {sel.length || ''} as holiday</button>
                <button className="btn danger" type="button" disabled={busy || !selHolidays} onClick={removeHolidays}>Remove holiday</button>
              </div>
              <h3 style={{ marginTop: 22, fontSize: '1rem' }}>Upcoming holidays</h3>
              {holidays.length === 0 && <p className="note">None yet.</p>}
              <ul className="hol-list">
                {holidays.map((h) => (
                  <li key={h.date}><b>{nice(h.date)}</b> {h.label}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <details className="card" style={{ marginBottom: 18 }}>
        <summary style={{ cursor: 'pointer', fontWeight: 700 }}>Add one slot</summary>
        <form className="form2" onSubmit={addOne} style={{ marginTop: 14, gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
          <div><label htmlFor="sc">Counsellor</label>
            <select id="sc" value={one.counsellor} onChange={setO('counsellor')} required>
              {counsellors.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select></div>
          <div><label htmlFor="sd">Date</label><input id="sd" type="date" min={today} value={one.date} onChange={setO('date')} required /></div>
          <div><label htmlFor="st">Start time</label><input id="st" type="time" value={one.time} onChange={setO('time')} required /></div>
          <div><label htmlFor="sp">Price (₹)</label><input id="sp" type="number" min="0" value={one.price} onChange={setO('price')} required /></div>
          <button className="btn" type="submit" disabled={busy}>Add slot</button>
        </form>
      </details>

      {settings && <p className="note" style={{ marginBottom: 14 }}>Sessions last {settings.durationMin} minutes. Lunch break {settings.lunchFrom} to {settings.lunchTo}. Times are in IST.</p>}
      <div className="card tw">
        <table>
          <thead><tr><th>Date</th><th>Time</th><th>Counsellor</th><th>Price</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {slots.length === 0 && <tr><td colSpan="6" className="note">No upcoming slots. Pick days on the calendar above.</td></tr>}
            {slots.map((s) => (
              <tr key={s._id}>
                <td>{fmtDate(s.start)}</td><td>{fmtTime(s.start)}</td><td>{s.counsellor?.name}</td><td>{rupees(s.price)}</td>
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
