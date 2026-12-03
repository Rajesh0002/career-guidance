// SMS_PROVIDER = fast2sms | twilio | console (default)
// India needs a registered sender ID and message template (DLT) for transactional SMS.
// Check the provider's template rules before going live.

function tenDigits(phone) {
  return String(phone).replace(/\D/g, '').slice(-10);
}

async function sendSms(phone, message) {
  const provider = (process.env.SMS_PROVIDER || 'console').toLowerCase();

  if (provider === 'fast2sms') {
    const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: { authorization: process.env.FAST2SMS_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ route: process.env.FAST2SMS_ROUTE || 'dlt', message, numbers: tenDigits(phone) }),
    });
    if (!res.ok) throw new Error(`Fast2SMS error ${res.status}`);
    return { mocked: false };
  }

  if (provider === 'twilio') {
    const sid = process.env.TWILIO_SID;
    const body = new URLSearchParams({
      To: `+91${tenDigits(phone)}`,
      From: process.env.TWILIO_FROM,
      Body: message,
    });
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + Buffer.from(`${sid}:${process.env.TWILIO_TOKEN}`).toString('base64'),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    });
    if (!res.ok) throw new Error(`Twilio error ${res.status}`);
    return { mocked: false };
  }

  console.log(`[sms:console] to=${phone} message="${message}"`);
  return { mocked: true };
}

module.exports = { sendSms };
