import React from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from '../src/App.jsx';
import { AuthProvider, useAuth } from '../src/auth.jsx';
import { api, resetDemo } from './mockApi.js';
import '../src/styles.css';
import './demo.css';

// The bar is hidden for clients. Add ?bar to the address to show it (Careerthunai-demo.html?bar).
const SHOW_BAR = /[?&]bar\b/.test(location.search);
if (SHOW_BAR) document.body.classList.add('has-bar');

const ROLES = [
  ['Student', 'student@demo.example', 'student123'],
  ['Admin', 'admin@careerthunai.example', 'admin123'],
  ['Counsellor', 'sangeetha@careerthunai.example', 'counsellor123'],
];

function DemoBar() {
  const { user, login, logout } = useAuth();
  async function as(email, password) {
    logout();
    const d = await api('/auth/login', { method: 'POST', body: { email, password } });
    login(d);
    location.hash = d.user.role === 'admin' ? '#/admin' : d.user.role === 'counsellor' ? '#/counsellor' : '#/slots';
  }
  return (
    <div className="demobar" role="region" aria-label="Demo controls">
      <b>Interactive demo</b>
      <span className="dd">Sample data only. Nothing is saved to a server and no money is charged.</span>
      <span className="sp" />
      <span>View as:</span>
      {ROLES.map(([n, e, p]) => (
        <button key={n} className={user && user.email === e ? 'on' : ''} onClick={() => as(e, p)}>{n}</button>
      ))}
      <button className="reset" onClick={resetDemo}>Reset demo</button>
    </div>
  );
}

createRoot(document.getElementById('root')).render(
  <HashRouter>
    <AuthProvider>
      <App />
      {SHOW_BAR && <DemoBar />}
    </AuthProvider>
  </HashRouter>
);
