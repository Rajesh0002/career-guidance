import React, { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { fmtFull, fmtTime, istDay } from '../../util.js';
import { StatusPill } from '../MyBookings.jsx';

export default function Sessions() {
  const { say } = useAuth();
  const [me, setMe] = useState(null);
  const [list, setList] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api('/counsellor/me'), api('/counsellor/sessions')])
      .then(([m, s]) => {
        setMe(m);
        setList(s);
      })
      .catch((e) => setError(e.message));
  }, []);

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      say('Link copied');
    } catch {
      say(text);
    }
  }

  const now = Date.now();
  const end = (s) => new Date(s.start).getTime() + s.durationMin * 60000;
  const upcoming = (list || []).filter((s) => s.status === 'CONFIRMED' && end(s) >= now);
  const past = (list || []).filter((s) => !(s.status === 'CONFIRMED' && end(s) >= now)).reverse();
  const today = istDay(new Date());
  const todayCount = upcoming.filter((s) => istDay(s.start) === today).length;

  const Row = ({ s, showJoin }) => (
    <tr>
      <td>{fmtFull(s.start)}</td>
      <td>{s.student.name}</td>
      <td>{s.student.phone}<div className="note">{s.student.email}</div></td>
      <td><StatusPill s={s.status} /></td>
      {showJoin && (
        <td style={{ whiteSpace: 'nowrap' }}>
          {me?.meetLink ? (
            <>
              <a className="btn sm" href={me.meetLink} target="_blank" rel="noreferrer">Join</a>{' '}
              <button className="btn sm ghost" style={{ color: 'var(--fg)' }} onClick={() => copy(me.meetLink)}>Copy link</button>
            </>
          ) : <span className="note">No link set. Ask the admin.</span>}
        </td>
      )}
    </tr>
  );

  return (
    <div className="wrap view">
      <div className="head">
        <div>
          <h2>{me ? `Hi, ${me.name}` : 'My sessions'}</h2>
          {me && <p className="sub">{me.topic}</p>}
        </div>
      </div>
      {error && <div className="err" role="alert">{error}</div>}

      {list && (
        <div className="kpis" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
          <div className="card kpi"><strong>{todayCount}</strong><span>Sessions today</span></div>
          <div className="card kpi"><strong>{upcoming.length}</strong><span>Upcoming sessions</span></div>
          <div className="card kpi"><strong>{past.filter((s) => s.status === 'COMPLETED').length}</strong><span>Completed</span></div>
        </div>
      )}

      <div className="card tw" style={{ marginBottom: 18 }}>
        <h3 style={{ marginBottom: 8 }}>Upcoming sessions</h3>
        <table>
          <thead><tr><th>When</th><th>Student</th><th>Contact</th><th>Status</th><th>Meeting</th></tr></thead>
          <tbody>
            {list && upcoming.length === 0 && <tr><td colSpan="5" className="note">No upcoming sessions yet.</td></tr>}
            {upcoming.map((s) => <Row key={s.id} s={s} showJoin />)}
          </tbody>
        </table>
      </div>

      <div className="card tw">
        <h3 style={{ marginBottom: 8 }}>Past and cancelled</h3>
        <table>
          <thead><tr><th>When</th><th>Student</th><th>Contact</th><th>Status</th></tr></thead>
          <tbody>
            {list && past.length === 0 && <tr><td colSpan="4" className="note">Nothing here yet.</td></tr>}
            {past.map((s) => <Row key={s.id} s={s} />)}
          </tbody>
        </table>
      </div>
      <div className="rule">To cancel or move a session, ask the admin. Your session link is managed by the admin too. Times are in IST ({fmtTime(new Date())} now).</div>
    </div>
  );
}
