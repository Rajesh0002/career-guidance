import React, { useCallback, useEffect, useState } from 'react';
import { api, fetchImageUrl } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { fmtFull, rupees } from '../../util.js';
import { StatusPill } from '../MyBookings.jsx';

export default function AdminBookings() {
  const { say } = useAuth();
  const [list, setList] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [confirmId, setConfirmId] = useState(null); // inline cancel confirmation
  const [rejectId, setRejectId] = useState(null); // inline reject confirmation
  const [proof, setProof] = useState(null); // { url, name } of the screenshot being viewed

  async function openProof(b) {
    setError('');
    try {
      setProof({ url: await fetchImageUrl(`/admin/bookings/${b._id}/proof`), name: b.user?.name });
    } catch (e) {
      setError(e.message);
    }
  }
  function closeProof() {
    if (proof) URL.revokeObjectURL(proof.url);
    setProof(null);
  }

  const load = useCallback(() => {
    api('/admin/bookings').then(setList).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function act(key, fn, okMsg) {
    setError('');
    setBusy(key);
    try {
      await fn();
      if (okMsg) say(okMsg);
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="wrap view">
      <div className="head">
        <h2>Bookings</h2>
        <button
          className="btn sm"
          disabled={busy === 'all'}
          onClick={() => act('all', async () => { const r = await api('/admin/bookings/send-links', { method: 'POST' }); say(r.sent ? `Link emailed to ${r.sent} student${r.sent > 1 ? 's' : ''}` : 'No pending bookings'); }, '')}
        >
          Email link to all pending
        </button>
      </div>
      {error && <div className="err" role="alert">{error}</div>}
      {list.some((b) => b.status === 'VERIFYING') && (
        <div className="rule" style={{ marginTop: 0 }}><b>{list.filter((b) => b.status === 'VERIFYING').length} UPI payment(s) waiting.</b> Check your UPI app for the amount and reference, then press Confirm payment.</div>
      )}
      <div className="card tw">
        <table>
          <thead><tr><th>Student</th><th>Session</th><th>Counsellor</th><th>Amount</th><th>Status</th><th>Meeting link</th><th></th></tr></thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan="7" className="note">No bookings yet.</td></tr>}
            {[...list].sort((x, y) => (y.status === 'VERIFYING') - (x.status === 'VERIFYING')).map((b) => (
              <tr key={b._id}>
                <td>{b.user?.name}<div className="note">{b.user?.email} · {b.user?.phone}</div></td>
                <td>{b.slot && fmtFull(b.slot.start)}</td>
                <td>{b.counsellor?.name}</td>
                <td>{rupees(b.amount)}</td>
                <td><StatusPill s={b.status} />{b.status === 'CANCELLED' && b.razorpayPaymentId && <div className="note">Refund by hand</div>}{b.paymentMethod === 'upi' && <div className="note">UPI · Ref {b.upiRef}{b.utr ? ` · UTR ${b.utr}` : ''}</div>}{b.paymentMethod === 'upi' && ['VERIFYING', 'CONFIRMED', 'CANCELLED'].includes(b.status) && (b.hasProof ? <button className="btn sm ghost" style={{ color: 'var(--fg)', marginTop: 6 }} onClick={() => openProof(b)}>View screenshot</button> : b.status === 'VERIFYING' ? <div className="note">No screenshot yet</div> : null)}</td>
                <td>
                  {b.status === 'CONFIRMED' && (b.linkSentAt
                    ? <span className="pill ok">Link sent</span>
                    : <button className="btn sm" disabled={busy === b._id} onClick={() => act(b._id, () => api(`/admin/bookings/${b._id}/send-link`, { method: 'POST' }), 'Link emailed and texted')}>Email link</button>)}
                </td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  {b.status === 'VERIFYING' && (rejectId === b._id ? (
                    <>
                      <button className="btn danger sm" onClick={() => { setRejectId(null); act(b._id, () => api(`/admin/bookings/${b._id}/reject-payment`, { method: 'POST' }), 'Payment rejected. Slot is open again.'); }}>Yes, not received</button>{' '}
                      <button className="btn ghost sm" style={{ color: 'var(--fg)' }} onClick={() => setRejectId(null)}>Back</button>
                    </>
                  ) : (
                    <>
                      <button className="btn sm" disabled={busy === b._id} onClick={() => act(b._id, () => api(`/admin/bookings/${b._id}/confirm-payment`, { method: 'POST' }), 'Payment confirmed. The student was notified.')}>Confirm payment</button>{' '}
                      <button className="btn danger sm" onClick={() => setRejectId(b._id)}>Reject</button>
                    </>
                  ))}
                  {b.status === 'CONFIRMED' && (confirmId === b._id ? (
                    <>
                      <button className="btn danger sm" onClick={() => { setConfirmId(null); act(b._id, () => api(`/admin/bookings/${b._id}/cancel`, { method: 'POST' }), 'Booking cancelled. Slot is open again.'); }}>Yes, cancel</button>{' '}
                      <button className="btn ghost sm" style={{ color: 'var(--fg)' }} onClick={() => setConfirmId(null)}>Keep</button>
                    </>
                  ) : (
                    <button className="btn danger sm" onClick={() => setConfirmId(b._id)}>Cancel</button>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {proof && (
        <div className="ov" onClick={closeProof}>
          <div className="card proof-view" role="dialog" aria-label="Payment screenshot" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginBottom: 10 }}>Payment screenshot{proof.name ? ` from ${proof.name}` : ''}</h3>
            <img src={proof.url} alt="Payment screenshot uploaded by the student" />
            <p className="note" style={{ margin: '10px 0' }}>Check the amount and the reference in your own UPI app before confirming. A screenshot alone is not proof.</p>
            <button className="btn" onClick={closeProof}>Close</button>
          </div>
        </div>
      )}
      <div className="rule">Cancelling frees the slot for other students and tells the student by email and SMS. Any refund is paid by hand from the Razorpay dashboard.</div>
    </div>
  );
}
