import React, { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { fmtFull, rupees } from '../util.js';

const COLORS = ['#E8A020', '#1E8A5A', '#EAF4F0', '#E27B67', '#4A90D9'];

export default function Booked() {
  const { state } = useLocation();
  const { user } = useAuth();
  const [b, setB] = useState(null);
  const [reminder, setReminder] = useState(10);

  useEffect(() => {
    if (!state?.bookingId) return;
    api('/bookings/mine').then((d) => setB(d.bookings.find((x) => x.id === state.bookingId) || null)).catch(() => {});
    api('/public/settings').then((s) => setReminder(s.reminderMin)).catch(() => {});
  }, [state]);

  const confetti = useMemo(
    () => Array.from({ length: 36 }, (_, i) => ({ left: Math.random() * 100, delay: Math.random() * 0.6, color: COLORS[i % 5] })),
    []
  );

  if (!state?.bookingId) return <Navigate to="/my-bookings" replace />;

  return (
    <div className="wrap view">
      <div className="card narrow done">
        <div className="conf">
          {confetti.map((c, i) => (
            <i key={i} style={{ left: c.left + '%', background: c.color, animationDelay: c.delay + 's' }} />
          ))}
        </div>
        <svg viewBox="0 0 100 100" fill="none" stroke="var(--ok)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="50" cy="50" r="42" /><path d="M30 52l14 14 27-30" />
        </svg>
        <h2 style={{ marginBlock: '10px 6px' }}>Session booked</h2>
        {b && (
          <p className="sub" style={{ marginInline: 'auto' }}>
            {fmtFull(b.start)} with {b.counsellor.name}<br />Paid {rupees(b.amount)}. This slot is now hidden from other students.
          </p>
        )}
        <div className="rule" style={{ textAlign: 'left' }}>
          <b>Confirmation sent</b><br />
          Email to {user.email}<br />
          SMS to +91 {user.phone}<br />
          Reminder by email and SMS {reminder} minutes before the session
          {b?.meetLink && (<><br />Session link: <span className="link">{b.meetLink}</span></>)}
        </div>
        <div className="cta" style={{ justifyContent: 'center' }}>
          <Link className="btn" to="/my-bookings">View my bookings</Link>
          <Link className="btn ghost" style={{ color: 'var(--fg)' }} to="/slots">Book another</Link>
        </div>
      </div>
    </div>
  );
}
