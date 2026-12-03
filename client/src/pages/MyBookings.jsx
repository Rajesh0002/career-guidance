import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { fmtFull, rupees } from '../util.js';
import ProofUpload from '../components/ProofUpload.jsx';

export const StatusPill = ({ s }) => (
  <span className={'pill ' + (s === 'CONFIRMED' ? 'ok' : s === 'CANCELLED' ? 'bad' : s === 'VERIFYING' ? 'warn' : '')}>
    {s === 'VERIFYING' ? 'Payment under review' : s.charAt(0) + s.slice(1).toLowerCase()}
  </span>
);

export default function MyBookings() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/bookings/mine').then(setData).catch((e) => setError(e.message));
  }, []);

  return (
    <div className="wrap view">
      <div className="head"><h2>My bookings</h2></div>
      {error && <div className="err" role="alert">{error}</div>}
      <div className="card tw">
        <table>
          <thead>
            <tr><th>Session</th><th>Counsellor</th><th>Amount</th><th>Status</th><th>Session link</th></tr>
          </thead>
          <tbody>
            {data && data.bookings.length === 0 && (
              <tr><td colSpan="5" className="note">No bookings yet. Book a slot to see it here.</td></tr>
            )}
            {data?.bookings.map((b) => (
              <tr key={b.id}>
                <td>{fmtFull(b.start)}</td>
                <td>{b.counsellor.name}</td>
                <td>{rupees(b.amount)}</td>
                <td><StatusPill s={b.status} /></td>
                <td>
                  {b.meetLink ? <a className="link" href={b.meetLink} target="_blank" rel="noreferrer">{b.meetLink}</a> : b.whatsappLink ? (
                    <>
                      <ProofUpload bookingId={b.id} uploaded={b.hasProof} compact />
                      <div style={{ marginTop: 6 }}><a className="btn sm wa" href={b.whatsappLink} target="_blank" rel="noreferrer">Send on WhatsApp</a></div>
                      <div className="note">Ref {b.ref}. The link appears after the admin confirms.</div>
                    </>
                  ) : '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data && (
        <div className="rule">
          To cancel a booking, ask at least {data.cancelHours} hours before the session. Contact: {data.cancelContact || 'the admin'}
        </div>
      )}
    </div>
  );
}
