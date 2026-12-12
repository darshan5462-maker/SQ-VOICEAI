const { env } = require('../config/env');
const logger = require('../utils/logger');
const { cleanIndianPhone, toE164India, maskPhone } = require('../utils/phone');

function getNotificationStatus() {
  const twilio = Boolean(env.twilioAccountSid && env.twilioAuthToken && env.twilioFromNumber);
  const fast2sms = Boolean(env.fast2smsApiKey);
  return {
    sms: twilio || fast2sms,
    twilio,
    fast2sms,
  };
}

async function fetchWithTimeout(url, options, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function sendNotification({ to, message }) {
  const r = {};
  const phone10 = cleanIndianPhone(to);
  const phoneE164 = toE164India(phone10);

  if (!phone10 || phone10.length !== 10) {
    logger.warn('[SMS] Invalid phone number provided');
    r.error = 'invalid_phone';
    return r;
  }

  /* ── Twilio REST API ── */
  if (env.twilioAccountSid && env.twilioAuthToken && env.twilioFromNumber) {
    try {
      const creds = Buffer.from(`${env.twilioAccountSid}:${env.twilioAuthToken}`).toString('base64');
      const body = new URLSearchParams({
        To: phoneE164,
        From: env.twilioFromNumber,
        Body: message,
      });
      const resp = await fetchWithTimeout(
        `https://api.twilio.com/2010-04-01/Accounts/${env.twilioAccountSid}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${creds}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body,
        }
      );
      const data = await resp.json();
      if (data.sid) {
        r.sms = 'sent';
        r.provider = 'twilio';
        logger.info('[SMS] Twilio message dispatched', { to: maskPhone(phone10), sid: data.sid });
        return r;
      }
      r.twilio_error = data.message || data.code;
      logger.warn('[SMS] Twilio delivery error', { error: r.twilio_error });
    } catch (e) {
      r.twilio_exception = e.message;
      logger.warn('[SMS] Twilio request exception', { error: e.message });
    }
  }

  /* ── Fast2SMS fallback ── */
  if (env.fast2smsApiKey) {
    try {
      const resp = await fetchWithTimeout('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          authorization: env.fast2smsApiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          route: 'q',
          message,
          language: 'english',
          flash: 0,
          numbers: phone10,
        }),
      });
      const data = await resp.json();
      if (data.return === true) {
        r.sms = 'sent';
        r.provider = 'fast2sms';
        logger.info('[SMS] Fast2SMS message dispatched', { to: maskPhone(phone10) });
        return r;
      }
      r.fast2sms_error = data.message;
      logger.warn('[SMS] Fast2SMS delivery error', { error: data.message });
    } catch (e) {
      r.fast2sms_exception = e.message;
      logger.warn('[SMS] Fast2SMS request exception', { error: e.message });
    }
  }

  /* ── No provider worked ── */
  if (!r.sms) {
    logger.info('[SMS] No active SMS provider; message logged', { to: maskPhone(phone10) });
    r.logged = true;
  }

  return r;
}

module.exports = {
  sendNotification,
  getNotificationStatus,
};
