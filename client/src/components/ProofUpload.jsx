import React, { useRef, useState } from 'react';
import { uploadProof } from '../api.js';

// Lets a student upload the payment screenshot for a UPI booking.
export default function ProofUpload({ bookingId, uploaded = false, onUploaded, compact = false }) {
  const input = useRef(null);
  const [state, setState] = useState(uploaded ? 'done' : 'idle'); // idle | uploading | done | error
  const [error, setError] = useState('');
  const [preview, setPreview] = useState('');

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setState('error');
      setError('Please choose an image (a screenshot).');
      return;
    }
    setError('');
    setState('uploading');
    try {
      await uploadProof(bookingId, file);
      setPreview(URL.createObjectURL(file));
      setState('done');
      onUploaded?.();
    } catch (err) {
      setState('error');
      setError(err.message);
    }
  }

  return (
    <div className="proof">
      <input ref={input} id={`proof-${bookingId}`} type="file" accept="image/*" hidden onChange={pick} />
      {preview && !compact && <img className="proof-img" src={preview} alt="Your uploaded payment screenshot" />}
      <button type="button" className={'btn sm' + (state === 'done' ? ' ghost' : '')} style={state === 'done' ? { color: 'var(--fg)' } : undefined} disabled={state === 'uploading'} onClick={() => input.current.click()}>
        {state === 'uploading' ? 'Uploading…' : state === 'done' ? 'Replace screenshot' : 'Upload payment screenshot'}
      </button>
      {state === 'done' && <span className="pill ok" style={{ marginLeft: 8 }}>Screenshot uploaded</span>}
      {error && <div className="err" role="alert" style={{ marginTop: 8 }}>{error}</div>}
    </div>
  );
}
