import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';

// Opened from the emailed link: /reset-password#<token>
export default function ResetPassword() {
  const { logout, say } = useAuth();
  const nav = useNavigate();
  const token = useLocation().hash.slice(1);
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (password !== again) return setError('The two passwords do not match');
    setBusy(true);
    try {
      await api('/auth/reset', { method: 'POST', body: { token, password } });
      logout();
      say('Password changed. Please log in.');
      nav('/login', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-form">
      <form className="card" onSubmit={submit}>
        <h2 style={{ marginBottom: 14 }}>Set a new password</h2>
        {error && <div className="err" role="alert">{error}</div>}
        <label htmlFor="password">New password</label>
        <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} autoComplete="new-password" />
        <label htmlFor="again">Type it again</label>
        <input id="again" type="password" value={again} onChange={(e) => setAgain(e.target.value)} required minLength={6} autoComplete="new-password" />
        <button className="btn" style={{ width: '100%' }} disabled={busy || !token}>{busy ? 'Please wait…' : 'Change password'}</button>
        {!token && <p className="note" style={{ marginTop: 14 }}>Open this page from the link in your email.</p>}
      </form>
    </div>
  );
}
