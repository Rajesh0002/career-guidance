import React, { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { fmtFull, rupees } from '../util.js';
import UpiPay from '../components/UpiPay.jsx';

function loadRazorpay() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = resolve;
    s.onerror = () => reject(new Error('Could not load the payment window. Check your internet and try again.'));
    document.body.appendChild(s);
  });
}

export default function Book() {
  const { state } = useLocation();
  const { user } = useAuth();
  const nav = useNavigate();
  const [settings, setSettings] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [demo, setDemo] = useState(null); // demo payment dialog
  const [upi, setUpi] = useState(null); // manual UPI payment dialog

  useEffect(() => {
    api('/public/settings').then(setSettings).catch(() => {});
  }, []);

  if (!state?.slot) return <Navigate to="/slots" replace />;
  const { slot, counsellor } = state;

  async function verify(order, payment) {
    setBusy(true);
    try {
      const r = await api('/bookings/verify', {
        method: 'POST',
        body: { bookingId: order.bookingId, razorpay_order_id: order.orderId, razorpay_payment_id: payment.id, razorpay_signature: payment.signature },
      });
      nav('/booked', { replace: true, state: { bookingId: r.bookingId } });
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  async function abandon(order) {
    api(`/bookings/${order.bookingId}/abandon`, { method: 'POST' }).catch(() => {});
    setBusy(false);
  }

  async function pay() {
    setError('');
    setBusy(true);
    let order;
    try {
      order = await api('/bookings/order', { method: 'POST', body: { slotId: slot._id } });
    } catch (e) {
      setError(e.message);
      setBusy(false);
      return;
    }

    if (order.method === 'upi') {
      setUpi(order);
      return;
    }

    if (order.demo) {
      setDemo(order);
      return;
    }

    try {
      await loadRazorpay();
      const rz = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: 'INR',
        name: 'Careerthunai',
        description: `Session with ${counsellor?.name || 'counsellor'}`,
        order_id: order.orderId,
        prefill: { name: user.name, email: user.email, contact: user.phone },
        theme: { color: '#0E3B35' },
        handler: (resp) => verify(order, { id: resp.razorpay_payment_id, signature: resp.razorpay_signature }),
        modal: { ondismiss: () => abandon(order) },
      });
      rz.on('payment.failed', (resp) => {
        setError(resp.error?.description || 'Payment failed. The slot was not booked.');
      });
      rz.open();
    } catch (e) {
      setError(e.message);
      abandon(order);
    }
  }

  return (
    <div className="wrap view">
      <div className="card narrow">
        <h2>Confirm your booking</h2>
        {error && <div className="err" role="alert" style={{ marginTop: 14 }}>{error}</div>}
        <dl className="kv">
          <dt>Counsellor</dt><dd>{counsellor?.name}</dd>
          <dt>When</dt><dd>{fmtFull(slot.start)}</dd>
          <dt>Duration</dt><dd>{slot.durationMin} minutes</dd>
          <dt>Price</dt><dd>{rupees(slot.price)}</dd>
        </dl>
        {settings && (
          <div className="rule">
            To cancel, ask at least {settings.cancelHours} hours before the session. Contact: {settings.cancelContact || 'the admin'}
          </div>
        )}
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn ghost" style={{ color: 'var(--fg)' }} onClick={() => nav('/slots')} disabled={busy}>Back</button>
          <button className="btn" style={{ flex: 1 }} onClick={pay} disabled={busy}>{busy ? 'Please wait…' : `Pay ${rupees(slot.price)}`}</button>
        </div>
      </div>

      {upi && (
        <UpiPay
          order={upi}
          onCancel={() => { abandon(upi); setUpi(null); }}
          onFinish={() => nav('/my-bookings', { replace: true })}
        />
      )}

      {demo && (
        <div className="ov">
          <div className="card" style={{ width: 'min(380px,100%)' }} role="dialog" aria-label="Demo payment">
            <span className="pill warn">Demo mode</span>
            <h3 style={{ margin: '10px 0 6px' }}>Pay {rupees(slot.price)}</h3>
            <p className="note">Razorpay keys are not set, so no real money is charged. Add keys in the server .env to take real payments.</p>
            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <button className="btn ghost" style={{ color: 'var(--fg)' }} onClick={() => { abandon(demo); setDemo(null); }}>Cancel</button>
              <button className="btn" style={{ flex: 1 }} onClick={() => { const o = demo; setDemo(null); verify(o, { id: 'pay_demo_' + Date.now(), signature: 'demo_signature' }); }}>Complete demo payment</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
