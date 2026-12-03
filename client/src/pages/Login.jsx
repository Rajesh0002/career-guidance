import React, { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';

export default function Login() {
  const { user, login, say } = useAuth();
  const nav = useNavigate();
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const home = (u) => (u.role === 'admin' ? '/admin' : u.role === 'counsellor' ? '/counsellor' : '/slots');
  if (user) return <Navigate to={home(user)} replace />;

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data = await api(mode === 'login' ? '/auth/login' : '/auth/register', { method: 'POST', body: f });
      login(data);
      say(`Welcome, ${data.user.name}`);
      nav(home(data.user));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <aside className="auth-side">
        <span className="eyebrow"><span>Careerthunai</span><span className="tamil">· துணை</span></span>
        <h2>Your next step starts with <em>one conversation</em>.</h2>
        <ul>
          <li>Choose your own counsellor</li>
          <li>Pay with UPI, card or net banking</li>
          <li>Get your session link by email and SMS</li>
          <li>Counsellors and admin: log in with the account you were given</li>
        </ul>
      </aside>
      <div className="auth-form">
      <form className="card" onSubmit={submit}>
        <h2 style={{ marginBottom: 14 }}>{mode === 'login' ? 'Login' : 'Create account'}</h2>
        {error && <div className="err" role="alert">{error}</div>}
        {mode === 'register' && (
          <>
            <label htmlFor="name">Full name</label>
            <input id="name" value={f.name} onChange={set('name')} required autoComplete="name" />
            <label htmlFor="phone">Mobile number (for SMS)</label>
            <input id="phone" type="tel" value={f.phone} onChange={set('phone')} required autoComplete="tel" placeholder="10-digit number" />
          </>
        )}
        <label htmlFor="email">Email</label>
        <input id="email" type="email" value={f.email} onChange={set('email')} required autoComplete="email" />
        <label htmlFor="password">Password</label>
        <input id="password" type="password" value={f.password} onChange={set('password')} required minLength={mode === 'register' ? 6 : undefined} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
        <button className="btn" style={{ width: '100%' }} disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Login' : 'Register'}</button>
        <p className="note" style={{ marginTop: 14 }}>
          {mode === 'login' ? 'New student? ' : 'Already registered? '}
          <button type="button" className="btn sm ghost" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>
            {mode === 'login' ? 'Create account' : 'Login'}
          </button>
        </p>
      </form>
      </div>
    </div>
  );
}
