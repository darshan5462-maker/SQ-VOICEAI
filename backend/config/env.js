const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const parsePositiveInt = (val, fallback) => {
  const parsed = Number.parseInt(val, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const parseOrigins = (raw) => {
  if (!raw) return [];
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: parsePositiveInt(process.env.PORT, 3000),
  host: process.env.HOST || '0.0.0.0',

  // Frontend & CORS
  frontendUrl: process.env.FRONTEND_URL || '',
  allowedOrigins: parseOrigins(process.env.ALLOWED_ORIGINS),
  serveFrontend: process.env.SERVE_FRONTEND
    ? process.env.SERVE_FRONTEND === 'true'
    : process.env.NODE_ENV !== 'production',

  // OpenAI
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiRealtimeModel: process.env.OPENAI_REALTIME_MODEL || 'gpt-realtime',
  openaiChatModel: process.env.OPENAI_CHAT_MODEL || 'gpt-4o',
  openaiVoice: process.env.OPENAI_VOICE || 'alloy',

  // Twilio / Fast2SMS
  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID || '',
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN || '',
  twilioFromNumber: process.env.TWILIO_FROM_NUMBER || '',
  fast2smsApiKey: process.env.FAST2SMS_API_KEY || '',
  clinicEmergencyPhone: process.env.CLINIC_EMERGENCY_PHONE || '',

  // Google Sheets
  googleSheetsId: process.env.GOOGLE_SHEETS_ID || '',
  googleServiceAccount: process.env.GOOGLE_SERVICE_ACCOUNT || '',

  // Limits & timeouts
  requestBodyLimit: process.env.REQUEST_BODY_LIMIT || '256kb',
  apiTimeoutMs: parsePositiveInt(process.env.API_TIMEOUT_MS, 25000),
  rateLimitWindowMs: parsePositiveInt(process.env.RATE_LIMIT_WINDOW_MS, 60000),
  rateLimitMaxRequests: parsePositiveInt(process.env.RATE_LIMIT_MAX_REQUESTS, 120),
  sensitiveRateLimitMax: parsePositiveInt(process.env.SENSITIVE_RATE_LIMIT_MAX, 20),
};

function validateEnv() {
  const missing = [];
  const warnings = [];

  if (!env.openaiApiKey) {
    missing.push('OPENAI_API_KEY');
  }

  const hasTwilio = Boolean(env.twilioAccountSid && env.twilioAuthToken && env.twilioFromNumber);
  const hasAnyTwilio = Boolean(env.twilioAccountSid || env.twilioAuthToken || env.twilioFromNumber);
  if (hasAnyTwilio && !hasTwilio) {
    warnings.push('Partial Twilio configuration detected (requires TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER).');
  }
  if (!hasTwilio && !env.fast2smsApiKey) {
    warnings.push('No SMS provider configured (Twilio or Fast2SMS). Notifications will be logged only.');
  }

  const hasSheets = Boolean(env.googleSheetsId && env.googleServiceAccount);
  if ((env.googleSheetsId || env.googleServiceAccount) && !hasSheets) {
    warnings.push('Partial Google Sheets configuration detected (requires both GOOGLE_SHEETS_ID and GOOGLE_SERVICE_ACCOUNT).');
  }
  if (env.googleServiceAccount) {
    try {
      JSON.parse(env.googleServiceAccount);
    } catch {
      warnings.push('GOOGLE_SERVICE_ACCOUNT is not valid JSON.');
    }
  }

  if (env.isProd && !env.frontendUrl && env.allowedOrigins.length === 0) {
    warnings.push('No FRONTEND_URL or ALLOWED_ORIGINS configured for production CORS.');
  }

  return {
    valid: missing.length === 0,
    missing,
    warnings,
    integrations: {
      openai: Boolean(env.openaiApiKey),
      twilio: hasTwilio,
      fast2sms: Boolean(env.fast2smsApiKey),
      googleSheets: hasSheets,
    },
  };
}

module.exports = { env, validateEnv };
