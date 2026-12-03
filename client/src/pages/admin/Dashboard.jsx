import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api.js';
import { fmtFull, rupees } from '../../util.js';
import { StatusPill } from '../MyBookings.jsx';

export default function Dashboard() {
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api('/admin/dashboard').then(setD).catch((e) => setError(e.message));
  }, []);

  return (
    <div className="wrap view">
      <div className="head"><h2>Dashboard</h2></div>
      {error && <div className="err" role="alert">{error}</div>}
      {d && (
        <>
          {d.pendingVerify > 0 && (
            <div className="rule" style={{ marginTop: 0 }}>
              <b>{d.pendingVerify} UPI payment{d.pendingVerify > 1 ? 's' : ''} to check.</b> <Link className="btn sm" to="/admin/bookings">Open Bookings</Link>
            </div>
          )}
          <div className="kpis">
            <div className="card kpi"><strong>{d.bookings}</strong><span>Bookings</span></div>
            <div className="card kpi"><strong>{d.openSlots}</strong><span>Open slots</span></div>
            <div className="card kpi"><strong>{d.students}</strong><span>Students</span></div>
            <div className="card kpi"><strong>{rupees(d.revenueThisMonth)}</strong><span>Revenue this month</span></div>
          </div>
          <div className="card tw">
            <h3 style={{ marginBottom: 8 }}>Latest bookings</h3>
            <table>
              <thead><tr><th>Student</th><th>Session</th><th>Counsellor</th><th>Amount</th><th>Status</th></tr></thead>
              <tbody>
                {d.latest.length === 0 && <tr><td colSpan="5" className="note">No bookings yet.</td></tr>}
                {d.latest.map((b) => (
                  <tr key={b._id}>
                    <td>{b.user?.name}</td><td>{b.slot && fmtFull(b.slot.start)}</td><td>{b.counsellor?.name}</td>
                    <td>{rupees(b.amount)}</td><td><StatusPill s={b.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
