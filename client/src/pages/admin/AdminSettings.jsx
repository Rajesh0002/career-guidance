import React, { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';

export default function AdminSettings() {
  const { say } = useAuth();
  const [s, setS] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/admin/settings').then(setS).catch((e) => setError(e.message));
  }, []);

  if (!s) return <div className="wrap view">{error ? <div className="err">{error}</div> : <p className="note">Loading…</p>}</div>;
  const set = (k) => (e) => setS({ ...s, [k]: e.target.value });

  async function save(e) {
    e.preventDefault();
    setError('');
    try {
      setS(await api('/admin/settings', { method: 'PUT', body: s }));
      say('Settings saved');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="wrap view">
      <div className="head"><h2>Settings</h2></div>
      <form className="card narrow" style={{ margin: 0 }} onSubmit={save}>
        {error && <div className="err" role="alert">{error}</div>}
        <h3 style={{ marginBottom: 10 }}>How students pay</h3>
        <label htmlFor="pm">Payment method</label>
        <select id="pm" value={s.paymentMode} onChange={set('paymentMode')}>
          <option value="razorpay">Razorpay (cards, UPI, net banking, automatic)</option>
          <option value="upi">UPI QR code (you confirm each payment)</option>
        </select>
        {s.paymentMode === 'upi' && (
          <>
            <label htmlFor="ui">Your UPI ID</label>
            <input id="ui" value={s.upiId} onChange={set('upiId')} placeholder="name@bank" autoComplete="off" />
            <label htmlFor="un">Name shown in the UPI app</label>
            <input id="un" value={s.upiName} onChange={set('upiName')} placeholder="Careerthunai" maxLength={40} />
            <label htmlFor="uw">Your WhatsApp number (students send the screenshot here)</label>
            <input id="uw" value={s.whatsapp} onChange={set('whatsapp')} placeholder="919876543210" inputMode="numeric" />
            <p className="note" style={{ margin: '-6px 0 14px' }}>Use the country code, for example 91 for India. The student pays by QR, taps "I have paid", and sends you the screenshot. You check your UPI app and press Confirm payment in Bookings.</p>
          </>
        )}
        <h3 style={{ margin: '8px 0 10px' }}>Sessions</h3>
        <label htmlFor="d">Session length (minutes)</label>
        <input id="d" type="number" min="5" value={s.durationMin} onChange={set('durationMin')} />
        <label htmlFor="p">Default price (₹)</label>
        <input id="p" type="number" min="0" value={s.defaultPrice} onChange={set('defaultPrice')} />
        <label htmlFor="lf">Lunch break starts</label>
        <input id="lf" type="time" value={s.lunchFrom} onChange={set('lunchFrom')} />
        <label htmlFor="lt">Lunch break ends</label>
        <input id="lt" type="time" value={s.lunchTo} onChange={set('lunchTo')} />
        <label htmlFor="rm">Reminder before session (minutes)</label>
        <input id="rm" type="number" min="1" value={s.reminderMin} onChange={set('reminderMin')} />
        <label htmlFor="ch">Ask to cancel at least (hours before)</label>
        <input id="ch" type="number" min="0" value={s.cancelHours} onChange={set('cancelHours')} />
        <label htmlFor="cc">Cancellation contact</label>
        <input id="cc" value={s.cancelContact} onChange={set('cancelContact')} />
        <button className="btn" type="submit">Save</button>
        <p className="note" style={{ marginTop: 10 }}>
          Razorpay keys, email and SMS provider details are secrets, so they are set in the server .env file, not here.
          The lunch break applies to new slots only.
        </p>
      </form>
    </div>
  );
}
