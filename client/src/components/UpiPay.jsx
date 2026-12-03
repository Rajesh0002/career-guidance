import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { rupees } from '../util.js';
import ProofUpload from './ProofUpload.jsx';

// Manual UPI payment: QR code (or a button that opens the UPI app on a phone),
// then "I have paid", then a WhatsApp button to send the screenshot to the admin.
export default function UpiPay({ order, onCancel, onFinish }) {
  const { say } = useAuth();
  const [qr, setQr] = useState('');
  const [utr, setUtr] = useState('');
  const [step, setStep] = useState('pay'); // pay | sent
  const [wa, setWa] = useState(order.whatsappLink);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    QRCode.toDataURL(order.upiLink, { width: 240, margin: 1 }).then(setQr).catch(() => {});
  }, [order.upiLink]);

  async function copy(text, what) {
    try {
      await navigator.clipboard.writeText(text);
      say(`${what} copied`);
    } catch {
      say(text);
    }
  }

  async function paid() {
    setError('');
    setBusy(true);
    try {
      const r = await api(`/bookings/${order.bookingId}/claim`, { method: 'POST', body: { utr } });
      setWa(r.whatsappLink);
      setStep('sent');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ov">
      <div className="card upi" role="dialog" aria-label="Pay by UPI">
        {step === 'pay' ? (
          <>
            <span className="pill warn">Pay within {order.holdMinutes} minutes</span>
            <h3 style={{ margin: '10px 0 4px' }}>Pay {rupees(order.amount)} by UPI</h3>
            {error && <div className="err" role="alert">{error}</div>}
            <div className="qr">
              {qr ? <img src={qr} alt={`UPI QR code to pay ${rupees(order.amount)} to ${order.upiId}`} width="200" height="200" /> : <div className="spin" />}
              <p className="note">Scan with any UPI app (Google Pay, PhonePe, Paytm, BHIM)</p>
            </div>
            <a className="btn" href={order.upiLink} style={{ width: '100%' }}>Open my UPI app</a>
            <p className="note" style={{ textAlign: 'center', margin: '6px 0 12px' }}>On a phone, tap this button instead of scanning.</p>
            <dl className="kv" style={{ margin: '0 0 12px' }}>
              <dt>Pay to</dt><dd>{order.upiId} <button type="button" className="btn sm ghost" style={{ color: 'var(--fg)', padding: '2px 10px' }} onClick={() => copy(order.upiId, 'UPI ID')}>Copy</button></dd>
              <dt>Name</dt><dd>{order.payeeName}</dd>
              <dt>Amount</dt><dd>{rupees(order.amount)}</dd>
              <dt>Reference</dt><dd>{order.ref}</dd>
            </dl>
            <label htmlFor="utr">Transaction number (UTR), optional</label>
            <input id="utr" value={utr} onChange={(e) => setUtr(e.target.value.replace(/\s/g, ''))} placeholder="12-digit number from your UPI app" inputMode="numeric" maxLength={30} />
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn ghost" style={{ color: 'var(--fg)' }} onClick={onCancel} disabled={busy}>Cancel</button>
              <button className="btn" style={{ flex: 1 }} onClick={paid} disabled={busy}>{busy ? 'Please wait…' : 'I have paid'}</button>
            </div>
          </>
        ) : (
          <div className="done" style={{ textAlign: 'center' }}>
            <svg viewBox="0 0 100 100" fill="none" stroke="var(--ok)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="50" cy="50" r="42" /><path d="M30 52l14 14 27-30" />
            </svg>
            <h3 style={{ margin: '8px 0 6px' }}>Payment submitted</h3>
            <p className="note" style={{ marginBottom: 14 }}>
              Your slot is reserved. Upload a screenshot of your payment so the admin can confirm your booking faster.
            </p>
            <div style={{ marginBottom: 14 }}><ProofUpload bookingId={order.bookingId} /></div>
            <p className="note" style={{ margin: '0 0 8px' }}>Prefer WhatsApp? Open the chat, attach the screenshot and press send. The message is already written for you.</p>
            <a className="btn sm wa" href={wa} target="_blank" rel="noreferrer" style={{ marginBottom: 14 }}>Send on WhatsApp instead</a>
            <button className="btn ghost" style={{ color: 'var(--fg)', width: '100%' }} onClick={onFinish}>View my bookings</button>
          </div>
        )}
      </div>
    </div>
  );
}
