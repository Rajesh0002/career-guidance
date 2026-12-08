import React from 'react';
import { Routes, Route, NavLink, Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import Slots from './pages/Slots.jsx';
import Book from './pages/Book.jsx';
import Booked from './pages/Booked.jsx';
import MyBookings from './pages/MyBookings.jsx';
import Dashboard from './pages/admin/Dashboard.jsx';
import AdminSlots from './pages/admin/AdminSlots.jsx';
import AdminBookings from './pages/admin/AdminBookings.jsx';
import AdminCounsellors from './pages/admin/AdminCounsellors.jsx';
import AdminSettings from './pages/admin/AdminSettings.jsx';
import Sessions from './pages/counsellor/Sessions.jsx';
import MySlots from './pages/counsellor/MySlots.jsx';

// Copies each column heading onto its cells (data-label) so the phone layout can show a label per value.
function TableLabels() {
  React.useEffect(() => {
    const label = () => {
      document.querySelectorAll('table').forEach((t) => {
        const heads = [...t.querySelectorAll('thead th')].map((h) => h.textContent.trim());
        t.querySelectorAll('tbody tr').forEach((tr) => {
          [...tr.children].forEach((td, i) => {
            if (td.colSpan > 1) td.setAttribute('data-wide', '');
            else if (heads[i] && td.getAttribute('data-label') !== heads[i]) td.setAttribute('data-label', heads[i]);
          });
        });
      });
    };
    label();
    const mo = new MutationObserver(label);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);
  return null;
}

function Guard({ role, children }) {
  const { user, ready } = useAuth();
  if (!ready) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}

function Nav() {
  const { user, logout, say } = useAuth();
  const nav = useNavigate();
  const items = !user
    ? [['/', 'Home']]
    : user.role === 'counsellor'
    ? [['/counsellor', 'My sessions'], ['/counsellor/slots', 'My slots']]
    : user.role === 'admin'
    ? [['/admin', 'Dashboard'], ['/admin/slots', 'Slots'], ['/admin/bookings', 'Bookings'], ['/admin/counsellors', 'Counsellors'], ['/admin/settings', 'Settings']]
    : [['/', 'Home'], ['/slots', 'Available slots'], ['/my-bookings', 'My bookings']];
  return (
    <header className="nav">
      <div className="wrap">
        <Link to="/" className="logo" aria-label="Careerthunai home">
          <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
            <path d="M3 20c6-1 4-9 10-9s4 8 10 6" fill="none" stroke="#E8A020" strokeWidth="3" strokeLinecap="round" />
            <circle cx="3.5" cy="20" r="2.5" fill="#EAF4F0" />
            <circle cx="23" cy="17" r="2.5" fill="#E8A020" />
          </svg>
          <span>Career<b>thunai</b></span>
        </Link>
        <nav className="tabs" aria-label="Main">
          {items.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === '/' || to === '/admin' || to === '/counsellor'} className={({ isActive }) => 'tab' + (isActive ? ' active' : '')}>
              {label}
            </NavLink>
          ))}
        </nav>
        <span className="sp" />
        {user && <span className="who">Hi, {user.name}{user.role === 'admin' ? ' (admin)' : user.role === 'counsellor' ? ' (counsellor)' : ''}</span>}
        {user ? (
          <button className="btn sm" onClick={() => { logout(); say('Logged out'); nav('/'); }}>Logout</button>
        ) : (
          <Link className="btn sm" to="/login">Login</Link>
        )}
      </div>
    </header>
  );
}

export default function App() {
  return (
    <>
      <TableLabels />
      <Nav />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/slots" element={<Guard role="student"><Slots /></Guard>} />
          <Route path="/book/:slotId" element={<Guard role="student"><Book /></Guard>} />
          <Route path="/booked" element={<Guard role="student"><Booked /></Guard>} />
          <Route path="/my-bookings" element={<Guard role="student"><MyBookings /></Guard>} />
          <Route path="/counsellor" element={<Guard role="counsellor"><Sessions /></Guard>} />
          <Route path="/counsellor/slots" element={<Guard role="counsellor"><MySlots /></Guard>} />
          <Route path="/admin" element={<Guard role="admin"><Dashboard /></Guard>} />
          <Route path="/admin/slots" element={<Guard role="admin"><AdminSlots /></Guard>} />
          <Route path="/admin/bookings" element={<Guard role="admin"><AdminBookings /></Guard>} />
          <Route path="/admin/counsellors" element={<Guard role="admin"><AdminCounsellors /></Guard>} />
          <Route path="/admin/settings" element={<Guard role="admin"><AdminSettings /></Guard>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer>
        <div className="wrap">
          <span>© {new Date().getFullYear()} Careerthunai</span>
          <span className="tamil">துணை = companion</span>
        </div>
      </footer>
    </>
  );
}
