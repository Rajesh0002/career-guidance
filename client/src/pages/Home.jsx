import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { initials, t12 } from '../util.js';

// Avatar colours cycle by position so every counsellor looks distinct.
const AVATARS = [
  ['linear-gradient(135deg,#F5CE7A,#E8A020)', '#2A1A00'],
  ['linear-gradient(135deg,#6FD6A8,#1E8A5A)', '#06261a'],
  ['linear-gradient(135deg,#8DB8FF,#3E6FD1)', '#ffffff'],
  ['linear-gradient(135deg,#F1A08F,#B8402E)', '#ffffff'],
];
export const avatarStyle = (i) => ({ background: AVATARS[i % 4][0], color: AVATARS[i % 4][1] });

const STEPS = [
  { d: 'M6 8h32v28H6zM6 16h32M14 4v8M30 4v8', t: 'Choose a slot', p: 'Pick a counsellor, then a day and time. Every open slot shows its price.' },
  { d: 'M6 12h32v22H6zM6 20h32M12 28h8', t: 'Pay online', p: 'Pay by UPI or card. Nothing is booked until your payment is confirmed.' },
  { d: 'M22 6l5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2z', t: 'Meet your counsellor', p: 'Get an email and SMS with your session link, and a reminder before it starts.' },
];

const WHY = [
  { d: 'M16 20a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM4 36c0-7 5-11 12-11s12 4 12 11M30 14h10M30 20h10', t: 'Your own counsellor', p: 'Choose the person who fits your goal, from engineering to government exams.' },
  { d: 'M22 4l16 6v12c0 9-7 15-16 18C13 37 6 31 6 22V10zM15 22l5 5 9-10', t: 'Secure payment', p: 'Payments are checked on our server before a slot is confirmed.' },
  { d: 'M6 10h32v24H6zM6 12l16 12 16-12', t: 'Email and SMS', p: 'A confirmation the moment you pay, with the session link inside.' },
  { d: 'M22 6a16 16 0 1 0 0 32 16 16 0 0 0 0-32zM22 14v9l6 4', t: 'Never miss a session', p: 'A reminder arrives shortly before your session starts.' },
];

export default function Home() {
  const { user } = useAuth();
  const [counsellors, setCounsellors] = useState([]);
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    api('/public/counsellors').then(setCounsellors).catch(() => {});
    api('/public/settings').then(setSettings).catch(() => {});
  }, []);

  const bookTo = user ? (user.role === 'admin' ? '/admin' : user.role === 'counsellor' ? '/counsellor' : '/slots') : '/login';
  const first = counsellors[0];

  const faqs = [
    ['How do I book a session?', 'Log in, choose a counsellor, pick a day and time, and pay. Your slot is confirmed as soon as the payment succeeds.'],
    ['Which payment methods work?', settings?.paymentMode === 'upi' ? 'Pay by UPI: scan the QR code or open your UPI app, then send your payment screenshot on WhatsApp. Your booking is confirmed once the admin sees the payment.' : 'UPI, debit and credit cards, and net banking, all through Razorpay.'],
    ['When do I get the session link?', 'It is in your confirmation email and SMS right after payment, and in My bookings.'],
    ['How do I cancel?', settings ? `Contact ${settings.cancelContact || 'the admin'} at least ${settings.cancelHours} hours before the session. The admin cancels it for you and the slot opens again.` : 'Contact the admin. They cancel it for you and the slot opens again.'],
    ['What time zone are sessions in?', 'All times are Indian Standard Time (IST).'],
  ];

  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <div className="eyebrow in"><span>Career guidance</span><span className="tamil">· உங்கள் துணை</span></div>
            <h1 className="in d1">A companion for every <em>career</em> decision.</h1>
            <p className="lead in d2">Book a one-to-one session with a counsellor, pick a time that suits you and pay in a minute. Your slot is yours the moment payment succeeds.</p>
            <div className="cta in d3">
              <Link className="btn big" to={bookTo}>{user?.role === 'admin' ? 'Open admin panel' : user?.role === 'counsellor' ? 'Open my sessions' : 'Book a session'}</Link>
              <a className="btn big ghost" href="#how">See how it works</a>
            </div>
            <ul className="trust in d3">
              <li>{settings?.paymentMode === 'upi' ? 'Pay by UPI QR code' : 'UPI, cards, net banking'}</li>
              <li>Email and SMS confirmation</li>
              <li>Reminder before every session</li>
            </ul>
          </div>

          <div className="art" aria-hidden="true">
            <svg className="orbit" viewBox="0 0 400 400">
              <defs>
                <linearGradient id="g" x1="0" x2="1"><stop offset="0" stopColor="#E8A020" stopOpacity=".15" /><stop offset="1" stopColor="#E8A020" /></linearGradient>
              </defs>
              <circle cx="200" cy="200" r="175" fill="none" stroke="rgba(255,255,255,.14)" strokeDasharray="3 9" />
              <circle cx="200" cy="200" r="118" fill="none" stroke="rgba(255,255,255,.14)" strokeDasharray="3 9" />
              <path className="trail" d="M40 340 C 120 340 80 240 170 240 S 240 120 300 130 S 340 70 362 50" fill="none" stroke="url(#g)" strokeWidth="6" strokeLinecap="round" />
              <g fill="#EAF4F0">
                <circle className="node" style={{ animationDelay: '.6s' }} cx="40" cy="340" r="9" />
                <circle className="node" style={{ animationDelay: '1.4s' }} cx="170" cy="240" r="9" />
                <circle className="node" style={{ animationDelay: '2.2s' }} cx="300" cy="130" r="9" />
              </g>
            </svg>
            <div className="mock">
              <div className="mock-top">
                <div className="av" style={avatarStyle(0)}>{first ? initials(first.name) : 'CT'}</div>
                <div><b>{first ? first.name : 'Your counsellor'}</b><small>{first ? first.topic : 'Career guidance'}</small></div>
              </div>
              <div className="mock-row"><span>Time</span><b>10:00 AM</b></div>
              <div className="mock-row"><span>Duration</span><b>{settings ? settings.durationMin : 45} minutes</b></div>
              <div className="mock-btn">Session booked ✓</div>
            </div>
            <div className="float a"><b>Payment successful</b>Booking confirmed</div>
            <div className="float b"><b>Reminder</b>Your session starts soon</div>
            <div className="float c"><b>Link sent</b>Email and SMS</div>
          </div>
        </div>
        <svg className="curve" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0C240 60 480 60 720 30S1200 0 1440 40V60H0z" fill="var(--bg)" /></svg>
      </section>

      <section className="band wrap" id="how">
        <div className="sec-head">
          <span className="kicker">How it works</span>
          <h2>Three steps, no phone calls</h2>
        </div>
        <div className="steps">
          {STEPS.map((s, i) => (
            <div className="step" key={s.t}>
              <div className="step-n">{i + 1}</div>
              <svg viewBox="0 0 44 44" fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={s.d} /></svg>
              <h3>{s.t}</h3>
              <p>{s.p}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="soft">
        <div className="wrap band">
          <div className="sec-head">
            <span className="kicker">Our counsellors</span>
            <h2>Meet the counsellors</h2>
            <p className="sub">Pick the counsellor who fits your goal.{' '}
              {user?.role === 'admin' && <Link className="btn sm" to="/admin/counsellors">Edit counsellors</Link>}
            </p>
          </div>
          <div className="people">
            {counsellors.map((c, i) => (
              <div className="pcard" key={c._id}>
                <div className="pav" style={avatarStyle(i)}>{initials(c.name)}</div>
                <h3>{c.name}</h3>
                <span className="topic">{c.topic}</span>
                {user?.role !== 'admin' && user?.role !== 'counsellor' && <Link className="btn sm" to={user ? `/slots?c=${c._id}` : '/login'}>See slots</Link>}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="band wrap">
        <div className="sec-head">
          <span className="kicker">Why Careerthunai</span>
          <h2>Everything in one place</h2>
        </div>
        <div className="why">
          {WHY.map((w) => (
            <div className="why-i" key={w.t}>
              <div className="ico"><svg viewBox="0 0 44 44" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={w.d} /></svg></div>
              <h3>{w.t}</h3>
              <p>{w.p}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="soft">
        <div className="wrap band faq-wrap">
          <div className="sec-head">
            <span className="kicker">Questions</span>
            <h2>Good to know</h2>
          </div>
          <div className="faq">
            {faqs.map(([q, a]) => (
              <details key={q}><summary>{q}</summary><p>{a}</p></details>
            ))}
          </div>
        </div>
      </section>

      <section className="closer">
        <div className="wrap">
          <h2>Ready to plan your next step?</h2>
          <p>{settings ? `Sessions are ${settings.durationMin} minutes. Lunch break ${t12(settings.lunchFrom)} to ${t12(settings.lunchTo)}.` : 'Book your first session today.'}</p>
          <div className="cta"><Link className="btn big" to={bookTo}>{user ? 'Go to my account' : 'Login or register'}</Link></div>
        </div>
      </section>
    </>
  );
}
