# Careerthunai

Career guidance slot booking. MERN stack.

- Students register (name, email, mobile), pick a counsellor, pick a slot, pay with Razorpay, and get an email and SMS confirmation plus a reminder before the session.
- Admin manages counsellors (shown on the landing page), slots, bookings, settings, and emails the meeting link to students.
- A slot is held for 10 minutes while a student pays, so two students can never book the same slot. A booked slot disappears for everyone else.
- A daily lunch break (set by admin) blocks slot creation.
- Cancelling is manual: the admin cancels on request, the slot reopens, and the student is notified. Refunds are paid by hand from the Razorpay dashboard.

## Run locally

Needs Node 20+.

```
cd server
cp .env.example .env
npm install
npm start            # API on http://localhost:5000
```

With no `MONGO_URI`, development uses a temporary in-memory MongoDB with sample data (data is lost on restart).
Admin login in that mode: `admin@careerthunai.example` / `admin123`.

```
cd client
npm install
npm run dev          # http://localhost:5173 (proxies /api to port 5000)
```

For a single server: `cd client && npm run build`, then `npm start` in `server` also serves the built app.

## Demo mode (no keys)

- **Payments:** without `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` the app shows a "Demo mode" payment dialog and charges nothing. Demo mode is switched off when `NODE_ENV=production`.
- **Email:** without `SMTP_HOST`, emails are printed in the server console.
- **SMS:** `SMS_PROVIDER=console` prints SMS in the server console.

## Going live

1. Create a MongoDB Atlas database and set `MONGO_URI`.
2. Set `NODE_ENV=production`, a long random `JWT_SECRET`, and `ADMIN_EMAIL` / `ADMIN_PASSWORD`, then run `npm run seed` once. It creates the admin and three sample counsellors with slots. Edit or delete the samples in the admin panel.
3. Razorpay: add live `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`, and set up the webhook (see notes.txt).
4. Email: set the SMTP values (Brevo, SendGrid, Amazon SES or a Gmail app password).
5. SMS: set `SMS_PROVIDER` to `fast2sms` or `twilio` and its keys. In India, transactional SMS needs a registered sender ID and message template (DLT). Each SMS is charged by the provider.
6. Run behind HTTPS and set `CLIENT_URL` if the client is hosted on a different domain.

## Behaviour to know about

- Times are entered and shown in IST (Asia/Kolkata).
- Reminders and the release of expired payment holds run from a once-a-minute scheduler inside the server process. Run one server instance only, or move the scheduler to a separate worker.
- The session link is one fixed Meet or Zoom link per counsellor. It is shown to a student only for a confirmed booking.
- The payment is verified by signature on the server. A Razorpay webhook (`POST /api/payments/webhook`, events `payment.captured` and `order.paid`, secret in `RAZORPAY_WEBHOOK_SECRET`) also confirms bookings when a student pays and closes the tab.
- Failed logins are limited: 8 per account and 60 per IP every 15 minutes (in memory, so one server instance).
