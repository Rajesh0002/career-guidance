import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';

export default function AdminCounsellors() {
  const { say } = useAuth();
  const [list, setList] = useState([]);
  const [nw, setNw] = useState({ name: '', topic: '', meetLink: '', loginEmail: '', password: '' });
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api('/admin/counsellors').then(setList).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const edit = (id, k, v) => setList((l) => l.map((c) => (c._id === id ? { ...c, [k]: v } : c)));

  async function run(fn, msg) {
    setError('');
    try {
      await fn();
      say(msg);
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="wrap view">
      <div className="head">
        <div>
          <h2>Counsellors</h2>
          <p className="sub">These appear on the landing page under "Meet the counsellors". Give a counsellor a login so they can see their own sessions and manage their slots.</p>
        </div>
      </div>
      {error && <div className="err" role="alert">{error}</div>}
      <form
        className="card form2"
        style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))' }}
        onSubmit={(e) => { e.preventDefault(); run(async () => { const c = await api('/admin/counsellors', { method: 'POST', body: nw }); if (nw.loginEmail) await api(`/admin/counsellors/${c._id}/login`, { method: 'POST', body: { email: nw.loginEmail, password: nw.password } }); setNw({ name: '', topic: '', meetLink: '', loginEmail: '', password: '' }); }, 'Counsellor added. Now add slots for them.'); }}
      >
        <div><label htmlFor="nn">Name</label><input id="nn" value={nw.name} onChange={(e) => setNw({ ...nw, name: e.target.value })} required /></div>
        <div><label htmlFor="nt">Topic</label><input id="nt" value={nw.topic} onChange={(e) => setNw({ ...nw, topic: e.target.value })} required /></div>
        <div><label htmlFor="nl">Meet or Zoom link</label><input id="nl" value={nw.meetLink} onChange={(e) => setNw({ ...nw, meetLink: e.target.value })} placeholder="https://meet.google.com/..." /></div>
        <div><label htmlFor="ne">Login email (optional)</label><input id="ne" type="email" value={nw.loginEmail} onChange={(e) => setNw({ ...nw, loginEmail: e.target.value })} /></div>
        <div><label htmlFor="np">Login password</label><input id="np" type="password" minLength={6} value={nw.password} onChange={(e) => setNw({ ...nw, password: e.target.value })} autoComplete="new-password" /></div>
        <button className="btn" type="submit">Add counsellor</button>
      </form>
      <div className="card tw">
        <table>
          <thead><tr><th>Name</th><th>Topic</th><th>Meet or Zoom link</th><th>Login email</th><th>New password</th><th></th></tr></thead>
          <tbody>
            {list.map((c) => (
              <tr key={c._id}>
                <td><input aria-label="Name" value={c.name} onChange={(e) => edit(c._id, 'name', e.target.value)} /></td>
                <td><input aria-label="Topic" value={c.topic} onChange={(e) => edit(c._id, 'topic', e.target.value)} /></td>
                <td><input aria-label="Link" value={c.meetLink} onChange={(e) => edit(c._id, 'meetLink', e.target.value)} /></td>
                <td><input aria-label="Login email" type="email" value={c.loginEmail || ''} placeholder="no login yet" onChange={(e) => edit(c._id, 'loginEmail', e.target.value)} /></td>
                <td><input aria-label="New password" type="password" value={c.pw || ''} minLength={6} placeholder={c.loginEmail ? 'unchanged' : 'set a password'} autoComplete="new-password" onChange={(e) => edit(c._id, 'pw', e.target.value)} /></td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button className="btn sm" onClick={() => run(async () => { await api('/admin/counsellors/' + c._id, { method: 'PUT', body: c }); if (c.loginEmail) await api(`/admin/counsellors/${c._id}/login`, { method: 'POST', body: { email: c.loginEmail, password: c.pw || '' } }); }, 'Counsellor saved')}>Save</button>{' '}
                  <button className="btn danger sm" onClick={() => run(() => api('/admin/counsellors/' + c._id, { method: 'DELETE' }), 'Counsellor removed')}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
