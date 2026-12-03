// In-browser fake backend for the client demo. Same exports as src/api.js.
// Everything lives in memory (and localStorage), so the demo needs no server or database.
const TOKEN_KEY = 'ct_demo_token';
const DB_KEY = 'ct_demo_db_v1';

export const getToken = () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } };
export const setToken = (t) => { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ } };

const IST = 330 * 60000;
const istDate = (d) => new Date(d.getTime() + IST).toISOString().slice(0, 10);
const fromIST = (date, time) => new Date(`${date}T${time}:00+05:30`);
const hm = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
let seq = 1000;
const id = (p) => p + (++seq).toString(36) + Math.random().toString(36).slice(2, 5);

function seed() {
  const now = new Date();
  const db = {
    settings: { durationMin: 45, defaultPrice: 500, lunchFrom: '13:00', lunchTo: '14:00', reminderMin: 10, cancelHours: 24,
      cancelContact: 'hello@careerthunai.example · +91 98765 43210', paymentMode: 'razorpay',
      upiId: 'careerthunai@okbank', upiName: 'Careerthunai', whatsapp: '919876543210' },
    users: [
      { id: 'u_admin', name: 'Admin', email: 'admin@careerthunai.example', phone: '9876543210', role: 'admin', password: 'admin123' },
      { id: 'u_c1', name: 'Sangeetha R', email: 'sangeetha@careerthunai.example', role: 'counsellor', counsellor: 'c1', password: 'counsellor123' },
      { id: 'u_c2', name: 'Ravi Kumar', email: 'ravi@careerthunai.example', role: 'counsellor', counsellor: 'c2', password: 'counsellor123' },
      { id: 'u_c3', name: 'Anitha S', email: 'anitha@careerthunai.example', role: 'counsellor', counsellor: 'c3', password: 'counsellor123' },
      { id: 'u_s', name: 'Demo Student', email: 'student@demo.example', phone: '9000000001', role: 'student', password: 'student123' },
      { id: 'u_s2', name: 'Priya M', email: 'priya@demo.example', phone: '9000000002', role: 'student', password: 'x' },
      { id: 'u_s3', name: 'Arjun K', email: 'arjun@demo.example', phone: '9000000003', role: 'student', password: 'x' },
      { id: 'u_s4', name: 'Meena V', email: 'meena@demo.example', phone: '9000000004', role: 'student', password: 'x' },
    ],
    counsellors: [
      { _id: 'c1', name: 'Sangeetha R', topic: 'Class 10 & 12: choosing a stream and course', meetLink: 'https://meet.google.com/demo-sang-eth' },
      { _id: 'c2', name: 'Ravi Kumar', topic: 'Engineering & technology careers', meetLink: 'https://meet.google.com/demo-ravi-kmr' },
      { _id: 'c3', name: 'Anitha S', topic: 'Study abroad & scholarships', meetLink: 'https://meet.google.com/demo-ani-tha' },
    ],
    slots: [], bookings: [], holidays: [], proofs: {},
  };
  // Slots for the next 14 days (skip Sundays), 10:00-17:00, lunch skipped.
  const lunchFrom = hm('13:00'), lunchTo = hm('14:00');
  for (let d = 0; d < 14; d++) {
    const date = istDate(new Date(now.getTime() + d * 86400000));
    if (new Date(date + 'T12:00:00Z').getUTCDay() === 0) continue;
    for (const c of db.counsellors) {
      for (let t = hm('10:00'); t + 45 <= hm('17:00'); ) {
        if (t < lunchTo && t + 45 > lunchFrom) { t = lunchTo; continue; }
        const start = fromIST(date, `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`);
        if (start > now) db.slots.push({ _id: id('s'), counsellor: c._id, start: start.toISOString(), durationMin: 45, price: 500, status: 'open', heldBy: null, heldUntil: null });
        t += 45;
      }
    }
  }
  const open = (ci, n) => db.slots.filter((s) => s.counsellor === ci && s.status === 'open')[n];
  const mk = (user, slot, status, extra = {}) => {
    slot.status = status === 'CONFIRMED' || status === 'VERIFYING' ? (status === 'CONFIRMED' ? 'booked' : 'held') : slot.status;
    slot.heldBy = user; slot.heldUntil = status === 'VERIFYING' ? new Date(now.getTime() + 48 * 3600000).toISOString() : null;
    db.bookings.push({ _id: id('b'), user, slot: slot._id, counsellor: slot.counsellor, amount: slot.price, status, paymentMethod: 'razorpay',
      upiRef: '', utr: '', razorpayPaymentId: 'pay_demo', linkSentAt: null, createdAt: new Date(now.getTime() - 3600000 * (db.bookings.length + 2)).toISOString(), ...extra });
  };
  mk('u_s2', open('c1', 3), 'CONFIRMED');
  mk('u_s3', open('c2', 5), 'CONFIRMED', { linkSentAt: now.toISOString() });
  mk('u_s4', open('c3', 8), 'VERIFYING', { paymentMethod: 'upi', upiRef: 'CT4F2A91', utr: '412345678901', razorpayPaymentId: '' });
  return db;
}

let db;
try { db = JSON.parse(localStorage.getItem(DB_KEY) || 'null'); } catch { db = null; }
if (!db) db = seed();
const save = () => { try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch { /* ignore */ } };
export const resetDemo = () => { try { localStorage.removeItem(DB_KEY); localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ } location.reload(); };

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const bad = (m, s = 400) => new HttpError(s, m);

const pubUser = (u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, counsellor: u.counsellor });
const me = () => { const t = getToken(); const u = db.users.find((x) => x.id === t); if (!u) throw bad('Please log in', 401); return u; };
const need = (role) => { const u = me(); if (u.role !== role) throw bad('Not allowed', 403); return u; };
const cOf = (cid) => db.counsellors.find((c) => c._id === cid);
const sOf = (sid) => db.slots.find((s) => s._id === sid);
const uOf = (uid) => db.users.find((u) => u.id === uid);
const clone = (x) => JSON.parse(JSON.stringify(x));

// Release holds that ran out.
function sweep() {
  const now = Date.now();
  for (const s of db.slots) if (s.status === 'held' && s.heldUntil && new Date(s.heldUntil) < now) {
    const b = db.bookings.find((x) => x.slot === s._id && x.status === 'PENDING');
    if (b) b.status = 'CANCELLED';
    s.status = 'open'; s.heldBy = null; s.heldUntil = null;
  }
}

function waLink(b, u) {
  const c = cOf(b.counsellor), s = sOf(b.slot);
  const when = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(s.start));
  const t = [`Hi, I have paid Rs ${b.amount} for my Careerthunai session.`, `Name: ${u.name}`, `Booking ref: ${b.upiRef}`, `Session: ${c.name}, ${when}`, ...(b.utr ? ['UTR: ' + b.utr] : []), 'Screenshot attached.'].join('\n');
  return `https://wa.me/${db.settings.whatsapp}?text=${encodeURIComponent(t)}`;
}

function createSlots({ ids, dates, startTime, endTime, price }) {
  const s = db.settings;
  if (!/^\d{2}:\d{2}$/.test(startTime || '') || !/^\d{2}:\d{2}$/.test(endTime || '')) throw bad('Start and end time are required');
  const list = [...new Set(dates || [])].sort();
  if (!list.length) throw bad('Pick at least one date on the calendar');
  const a0 = hm(startTime), a1 = hm(endTime);
  if (a1 - a0 < s.durationMin) throw bad(`Working hours must be at least ${s.durationMin} minutes long`);
  const cost = price === undefined || price === '' || price === null ? s.defaultPrice : Number(price);
  const lf = hm(s.lunchFrom), lt = hm(s.lunchTo);
  const times = [];
  for (let t = a0; t + s.durationMin <= a1; ) { if (t < lt && t + s.durationMin > lf) { t = lt; continue; } times.push(t); t += s.durationMin; }
  const hol = new Set(db.holidays.map((h) => h.date));
  const now = new Date(); const dur = s.durationMin * 60000;
  let created = 0, skipped = 0; const holidayDays = list.filter((d) => hol.has(d)).length;
  for (const cid of ids) {
    const taken = db.slots.filter((x) => x.counsellor === cid).map((x) => [new Date(x.start).getTime(), new Date(x.start).getTime() + x.durationMin * 60000]);
    for (const d of list) {
      if (hol.has(d)) continue;
      for (const t of times) {
        const start = fromIST(d, `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`);
        const a = start.getTime(), b = a + dur;
        if (start <= now || taken.some(([x, y]) => a < y && b > x)) { skipped++; continue; }
        taken.push([a, b]);
        db.slots.push({ _id: id('s'), counsellor: cid, start: start.toISOString(), durationMin: s.durationMin, price: cost, status: 'open', heldBy: null, heldUntil: null });
        created++;
      }
    }
  }
  return { created, skipped, holidayDays };
}

const populated = (b) => ({ ...clone(b), user: pick(uOf(b.user), ['name', 'email', 'phone']), slot: pick(sOf(b.slot), ['start', 'durationMin']), counsellor: pick(cOf(b.counsellor), ['name']), hasProof: !!db.proofs[b._id] });
const pick = (o, keys) => (o ? Object.fromEntries(keys.map((k) => [k, o[k]])) : o);

function confirm(b) {
  const s = sOf(b.slot);
  s.status = 'booked'; s.heldBy = b.user; s.heldUntil = null; b.status = 'CONFIRMED';
}

const routes = [];
const R = (method, re, fn) => routes.push([method, new RegExp('^' + re + '$'), fn]);

R('POST', '/auth/register', ({ body: f }) => {
  if (!f.name || !f.email || !f.password) throw bad('Name, email and password are required');
  if (f.password.length < 6) throw bad('Password must be at least 6 characters');
  const phone = String(f.phone || '').replace(/\D/g, '').slice(-10);
  if (phone.length !== 10) throw bad('Enter a 10-digit mobile number');
  if (db.users.find((u) => u.email === f.email.toLowerCase())) throw bad('This email is already registered. Please log in.', 409);
  const u = { id: id('u'), name: f.name, email: f.email.toLowerCase(), phone, role: 'student', password: f.password };
  db.users.push(u);
  return { token: u.id, user: pubUser(u) };
});
R('POST', '/auth/login', ({ body: f }) => {
  const u = db.users.find((x) => x.email === String(f.email || '').toLowerCase());
  if (!u || u.password !== (f.password || '')) throw bad('Wrong email or password', 401);
  return { token: u.id, user: pubUser(u) };
});
R('GET', '/auth/me', () => ({ user: pubUser(me()) }));

R('GET', '/public/counsellors', () => db.counsellors.map((c) => pick(c, ['_id', 'name', 'topic'])));
R('GET', '/public/settings', () => pick(db.settings, ['durationMin', 'lunchFrom', 'lunchTo', 'cancelHours', 'cancelContact', 'reminderMin', 'paymentMode']));
R('GET', '/public/holidays', () => clone(db.holidays));
R('GET', '/public/slots', ({ query }) => { sweep(); return db.slots.filter((s) => s.counsellor === query.counsellor && new Date(s.start) > new Date() && s.status === 'open').sort((a, b) => new Date(a.start) - new Date(b.start)).map((s) => pick(s, ['_id', 'start', 'durationMin', 'price'])); });

R('POST', '/bookings/order', ({ body }) => {
  const u = need('student'); sweep();
  const s = sOf(body.slotId);
  if (!s || s.status !== 'open' || new Date(s.start) <= new Date()) throw bad('Sorry, this slot was just taken. Please pick another.', 409);
  const upi = db.settings.paymentMode === 'upi';
  s.status = 'held'; s.heldBy = u.id; s.heldUntil = new Date(Date.now() + (upi ? 15 : 10) * 60000).toISOString();
  const b = { _id: id('b'), user: u.id, slot: s._id, counsellor: s.counsellor, amount: s.price, status: 'PENDING', paymentMethod: upi ? 'upi' : 'razorpay', upiRef: '', utr: '', razorpayPaymentId: '', linkSentAt: null, createdAt: new Date().toISOString() };
  db.bookings.push(b);
  if (upi) {
    b.upiRef = 'CT' + b._id.slice(-6).toUpperCase();
    const link = `upi://pay?pa=${encodeURIComponent(db.settings.upiId)}&pn=${encodeURIComponent(db.settings.upiName)}&am=${s.price.toFixed(2)}&cu=INR&tn=${encodeURIComponent(b.upiRef + ' Careerthunai session')}`;
    return { method: 'upi', bookingId: b._id, amount: s.price, ref: b.upiRef, upiId: db.settings.upiId, payeeName: db.settings.upiName, upiLink: link, whatsappLink: waLink(b, u), holdMinutes: 15 };
  }
  b.razorpayOrderId = 'order_demo_' + b._id;
  return { method: 'razorpay', bookingId: b._id, orderId: b.razorpayOrderId, amount: s.price * 100, keyId: 'demo', demo: true, holdMinutes: 10 };
});
R('POST', '/bookings/verify', ({ body }) => {
  const u = need('student');
  const b = db.bookings.find((x) => x._id === body.bookingId && x.user === u.id);
  if (!b) throw bad('Booking not found', 404);
  if (b.status !== 'CONFIRMED') { b.razorpayPaymentId = body.razorpay_payment_id; confirm(b); }
  return { ok: true, bookingId: b._id };
});
R('POST', '/bookings/([^/]+)/abandon', ({ m }) => {
  const b = db.bookings.find((x) => x._id === m[1] && x.status === 'PENDING');
  if (b) { b.status = 'CANCELLED'; const s = sOf(b.slot); s.status = 'open'; s.heldBy = null; s.heldUntil = null; }
  return { ok: true };
});
R('POST', '/bookings/([^/]+)/claim', ({ m, body }) => {
  const u = need('student');
  const b = db.bookings.find((x) => x._id === m[1] && x.user === u.id && x.paymentMethod === 'upi');
  if (!b || !['PENDING', 'VERIFYING'].includes(b.status)) throw bad('Booking not found', 404);
  const utr = String(body.utr || '').trim();
  if (utr && !/^[A-Za-z0-9]{6,30}$/.test(utr)) throw bad('The transaction number should be 6 to 30 letters or digits');
  const s = sOf(b.slot); s.status = 'held'; s.heldBy = u.id; s.heldUntil = new Date(Date.now() + 48 * 3600000).toISOString();
  b.status = 'VERIFYING'; b.utr = utr; b.claimedAt = new Date().toISOString();
  return { ok: true, ref: b.upiRef, whatsappLink: waLink(b, u) };
});
R('GET', '/bookings/mine', () => {
  const u = need('student');
  return {
    cancelHours: db.settings.cancelHours, cancelContact: db.settings.cancelContact,
    bookings: db.bookings.filter((b) => b.user === u.id && b.status !== 'PENDING').sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((b) => ({
      id: b._id, status: b.status, method: b.paymentMethod, ref: b.upiRef, hasProof: !!db.proofs[b._id], amount: b.amount,
      start: sOf(b.slot)?.start, durationMin: sOf(b.slot)?.durationMin, counsellor: pick(cOf(b.counsellor), ['name', 'topic']),
      meetLink: b.status === 'CONFIRMED' ? cOf(b.counsellor).meetLink : '', whatsappLink: b.status === 'VERIFYING' ? waLink(b, u) : '' })),
  };
});
R('POST', '/bookings/([^/]+)/proof', ({ m }) => { db.proofs[m[1]] = true; return { ok: true }; });

R('GET', '/admin/dashboard', () => {
  need('admin');
  const paid = db.bookings.filter((b) => ['CONFIRMED', 'COMPLETED'].includes(b.status));
  const ms = new Date(); ms.setDate(1); ms.setHours(0, 0, 0, 0);
  return { bookings: paid.length, openSlots: db.slots.filter((s) => s.status === 'open' && new Date(s.start) > new Date()).length,
    students: db.users.filter((u) => u.role === 'student').length,
    revenueThisMonth: paid.filter((b) => new Date(b.createdAt) >= ms).reduce((a, b) => a + b.amount, 0),
    latest: paid.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5).map(populated),
    pendingVerify: db.bookings.filter((b) => b.status === 'VERIFYING').length };
});
R('GET', '/admin/counsellors', () => { need('admin'); return db.counsellors.map((c) => ({ ...c, loginEmail: db.users.find((u) => u.counsellor === c._id)?.email || '' })); });
R('POST', '/admin/counsellors', ({ body }) => { need('admin'); if (!body.name || !body.topic) throw bad('Name and topic are required'); const c = { _id: id('c'), name: body.name, topic: body.topic, meetLink: body.meetLink || '' }; db.counsellors.push(c); return c; });
R('POST', '/admin/counsellors/([^/]+)/login', ({ m, body }) => {
  need('admin'); const c = cOf(m[1]); const email = String(body.email || '').trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw bad('Enter a valid login email');
  let u = db.users.find((x) => x.counsellor === m[1]);
  if (!u) { if (!body.password) throw bad('Set a password for the new login'); u = { id: id('u'), role: 'counsellor', counsellor: m[1], password: body.password }; db.users.push(u); }
  else if (body.password) u.password = body.password;
  u.name = c.name; u.email = email; return { ok: true, loginEmail: email };
});
R('PUT', '/admin/counsellors/([^/]+)', ({ m, body }) => { need('admin'); const c = cOf(m[1]); Object.assign(c, { name: body.name, topic: body.topic, meetLink: body.meetLink }); return c; });
R('DELETE', '/admin/counsellors/([^/]+)', ({ m }) => {
  need('admin');
  if (db.counsellors.length < 2) throw bad('Keep at least one counsellor');
  if (db.bookings.some((b) => b.counsellor === m[1] && b.status === 'CONFIRMED')) throw bad("Cancel this counsellor's bookings first");
  db.counsellors = db.counsellors.filter((c) => c._id !== m[1]); db.slots = db.slots.filter((s) => s.counsellor !== m[1]); db.users = db.users.filter((u) => u.counsellor !== m[1]);
  return { ok: true };
});
R('GET', '/admin/slots', () => { need('admin'); sweep(); return db.slots.slice().sort((a, b) => new Date(a.start) - new Date(b.start)).map((s) => ({ ...s, counsellor: pick(cOf(s.counsellor), ['_id', 'name']) })); });
R('POST', '/admin/slots/bulk', ({ body }) => { need('admin'); const ids = body.counsellors === 'all' ? db.counsellors.map((c) => c._id) : [body.counsellors].filter(Boolean); if (!ids.length) throw bad('Choose a counsellor'); return createSlots({ ...body, ids }); });
R('POST', '/admin/slots', ({ body }) => {
  need('admin'); const { counsellor, date, time, price } = body;
  if (!counsellor || !/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !/^\d{2}:\d{2}$/.test(time || '')) throw bad('Counsellor, date and time are required');
  const h = db.holidays.find((x) => x.date === date); if (h) throw bad(`That day is a holiday (${h.label})`);
  const st = fromIST(date, time); if (st < new Date()) throw bad('Pick a future date and time');
  const sm = hm(time), s = db.settings;
  if (sm < hm(s.lunchTo) && sm + s.durationMin > hm(s.lunchFrom)) throw bad(`That time overlaps the lunch break (${s.lunchFrom} to ${s.lunchTo})`);
  const a = st.getTime(), b = a + s.durationMin * 60000;
  if (db.slots.some((x) => x.counsellor === counsellor && a < new Date(x.start).getTime() + x.durationMin * 60000 && b > new Date(x.start).getTime())) throw bad('This counsellor already has a slot at that time', 409);
  const slot = { _id: id('s'), counsellor, start: st.toISOString(), durationMin: s.durationMin, price: price === undefined || price === '' ? s.defaultPrice : Number(price), status: 'open', heldBy: null, heldUntil: null };
  db.slots.push(slot); return slot;
});
R('DELETE', '/admin/slots/([^/]+)', ({ m }) => { need('admin'); const s = sOf(m[1]); if (!s) throw bad('Slot not found', 404); if (s.status !== 'open') throw bad('Only open slots can be deleted. Cancel the booking instead.'); db.slots = db.slots.filter((x) => x !== s); return { ok: true }; });
R('GET', '/admin/holidays', () => { need('admin'); return clone(db.holidays).sort((a, b) => a.date.localeCompare(b.date)); });
R('POST', '/admin/holidays', ({ body }) => {
  need('admin'); const list = [...new Set(body.dates || [])]; if (!list.length) throw bad('Pick at least one date on the calendar');
  let removedSlots = 0, bookedKept = 0;
  for (const date of list) {
    const label = (body.label || 'Holiday').trim() || 'Holiday';
    const h = db.holidays.find((x) => x.date === date); if (h) h.label = label; else db.holidays.push({ date, label });
    const from = fromIST(date, '00:00').getTime(), to = from + 86400000;
    const day = db.slots.filter((s) => new Date(s.start).getTime() >= from && new Date(s.start).getTime() < to);
    removedSlots += day.filter((s) => s.status === 'open').length; bookedKept += day.filter((s) => s.status !== 'open').length;
    db.slots = db.slots.filter((s) => !(day.includes(s) && s.status === 'open'));
  }
  return { added: list.length, removedSlots, bookedKept };
});
R('DELETE', '/admin/holidays/([^/]+)', ({ m }) => { need('admin'); db.holidays = db.holidays.filter((h) => h.date !== m[1]); return { ok: true }; });
R('GET', '/admin/bookings', () => { need('admin'); sweep(); return db.bookings.filter((b) => b.status !== 'PENDING').sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(populated); });
R('POST', '/admin/bookings/send-links', () => { need('admin'); let sent = 0; for (const b of db.bookings) if (b.status === 'CONFIRMED' && !b.linkSentAt) { b.linkSentAt = new Date().toISOString(); sent++; } return { sent }; });
R('POST', '/admin/bookings/([^/]+)/send-link', ({ m }) => { need('admin'); const b = db.bookings.find((x) => x._id === m[1] && x.status === 'CONFIRMED'); if (!b) throw bad('Confirmed booking not found', 404); b.linkSentAt = new Date().toISOString(); return { ok: true, linkSentAt: b.linkSentAt }; });
R('POST', '/admin/bookings/([^/]+)/cancel', ({ m }) => { need('admin'); const b = db.bookings.find((x) => x._id === m[1] && x.status === 'CONFIRMED'); if (!b) throw bad('Confirmed booking not found', 404); b.status = 'CANCELLED'; Object.assign(sOf(b.slot), { status: 'open', heldBy: null, heldUntil: null }); return { ok: true }; });
R('POST', '/admin/bookings/([^/]+)/confirm-payment', ({ m }) => { need('admin'); const b = db.bookings.find((x) => x._id === m[1] && x.status === 'VERIFYING'); if (!b) throw bad('This payment is not waiting for confirmation', 404); confirm(b); return { ok: true }; });
R('POST', '/admin/bookings/([^/]+)/reject-payment', ({ m }) => { need('admin'); const b = db.bookings.find((x) => x._id === m[1] && x.status === 'VERIFYING'); if (!b) throw bad('This payment is not waiting for confirmation', 404); b.status = 'CANCELLED'; Object.assign(sOf(b.slot), { status: 'open', heldBy: null, heldUntil: null }); return { ok: true }; });
R('GET', '/admin/settings', () => { need('admin'); return clone(db.settings); });
R('PUT', '/admin/settings', ({ body: b }) => {
  need('admin'); const s = clone(db.settings);
  if (b.durationMin !== undefined) s.durationMin = Math.max(5, Number(b.durationMin) || s.durationMin);
  if (b.defaultPrice !== undefined) s.defaultPrice = Math.max(0, Number(b.defaultPrice) || 0);
  if (/^\d{2}:\d{2}$/.test(b.lunchFrom || '')) s.lunchFrom = b.lunchFrom;
  if (/^\d{2}:\d{2}$/.test(b.lunchTo || '')) s.lunchTo = b.lunchTo;
  if (b.reminderMin !== undefined) s.reminderMin = Math.max(1, Number(b.reminderMin) || s.reminderMin);
  if (b.cancelHours !== undefined) s.cancelHours = Math.max(0, Number(b.cancelHours) || 0);
  if (b.cancelContact !== undefined) s.cancelContact = String(b.cancelContact);
  if (['razorpay', 'upi'].includes(b.paymentMode)) s.paymentMode = b.paymentMode;
  if (b.upiId !== undefined) { const v = String(b.upiId).trim(); if (v && !/^[\w.\-]{2,}@[a-zA-Z][a-zA-Z0-9]{1,}$/.test(v)) throw bad('Enter a valid UPI ID like name@bank'); s.upiId = v; }
  if (b.upiName !== undefined) s.upiName = String(b.upiName).trim().slice(0, 40);
  if (b.whatsapp !== undefined) { const d = String(b.whatsapp).replace(/\D/g, ''); if (d && (d.length < 10 || d.length > 15)) throw bad('Enter the WhatsApp number with country code, for example 919876543210'); s.whatsapp = d.length === 10 ? '91' + d : d; }
  if (s.paymentMode === 'upi' && (!s.upiId || !s.whatsapp)) throw bad('Enter the UPI ID and the WhatsApp number before choosing UPI payment');
  db.settings = s; return clone(s);
});

R('GET', '/counsellor/me', () => { const u = need('counsellor'); return pick(cOf(u.counsellor), ['name', 'topic', 'meetLink']); });
R('GET', '/counsellor/sessions', () => {
  const u = need('counsellor');
  return db.bookings.filter((b) => b.counsellor === u.counsellor && ['CONFIRMED', 'COMPLETED', 'CANCELLED'].includes(b.status) && sOf(b.slot))
    .map((b) => ({ id: b._id, status: b.status, start: sOf(b.slot).start, durationMin: sOf(b.slot).durationMin, student: pick(uOf(b.user), ['name', 'email', 'phone']) }))
    .sort((a, b) => new Date(a.start) - new Date(b.start));
});
R('GET', '/counsellor/slots', () => { const u = need('counsellor'); sweep(); return db.slots.filter((s) => s.counsellor === u.counsellor).sort((a, b) => new Date(a.start) - new Date(b.start)); });
R('POST', '/counsellor/slots/bulk', ({ body }) => { const u = need('counsellor'); return createSlots({ ids: [u.counsellor], dates: body.dates, startTime: body.startTime, endTime: body.endTime }); });
R('DELETE', '/counsellor/slots/([^/]+)', ({ m }) => { const u = need('counsellor'); const s = sOf(m[1]); if (!s || s.counsellor !== u.counsellor) throw bad('Slot not found', 404); if (s.status !== 'open') throw bad('Only open slots can be deleted. Ask the admin to cancel the booking.'); db.slots = db.slots.filter((x) => x !== s); return { ok: true }; });
R('GET', '/counsellor/holidays', () => clone(db.holidays));

export async function api(path, { method = 'GET', body } = {}) {
  await new Promise((r) => setTimeout(r, 120));
  const [p, qs] = path.split('?');
  const query = Object.fromEntries(new URLSearchParams(qs || ''));
  for (const [mth, re, fn] of routes) {
    const m = re.exec(p);
    if (mth === method && m) {
      try {
        const out = fn({ m, body: body || {}, query });
        save();
        return clone(out);
      } catch (e) {
        if (e instanceof HttpError) throw e;
        throw bad('Something went wrong');
      }
    }
  }
  throw bad('Not found', 404);
}

export async function fetchImageUrl() {
  // A sample payment screenshot drawn on the fly.
  const c = document.createElement('canvas'); c.width = 360; c.height = 520;
  const x = c.getContext('2d');
  x.fillStyle = '#f4f7f6'; x.fillRect(0, 0, 360, 520);
  x.fillStyle = '#0E3B35'; x.fillRect(0, 0, 360, 90);
  x.fillStyle = '#fff'; x.font = 'bold 22px sans-serif'; x.fillText('Payment successful', 24, 55);
  x.fillStyle = '#222'; x.font = 'bold 40px sans-serif'; x.fillText('₹500.00', 24, 170);
  x.font = '16px sans-serif'; x.fillStyle = '#555';
  ['To: Careerthunai', 'UTR: 412345678901', 'Sample screenshot (demo)'].forEach((t, i) => x.fillText(t, 24, 220 + i * 30));
  return c.toDataURL('image/png');
}

export async function uploadProof(bookingId) {
  await api(`/bookings/${bookingId}/proof`, { method: 'POST', body: {} });
}
