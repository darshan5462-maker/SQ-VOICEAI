const cors = require('cors');
const { env } = require('./env');

const DEFAULT_DEV_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5500',
  'http://127.0.0.1:5500',
  'http://localhost:8080',
  'http://127.0.0.1:8080',
];

function getAllowedOrigins() {
  const configured = new Set(env.allowedOrigins);
  if (env.frontendUrl) {
    configured.add(env.frontendUrl.replace(/\/+$/, ''));
  }
  if (env.isProd && configured.size === 0) {
    configured.add('https://sq-voice-agent.vercel.app');
  }
  if (!env.isProd) {
    DEFAULT_DEV_ORIGINS.forEach((origin) => configured.add(origin));
  }
  return configured;
}

function isOriginAllowed(origin, allowedSet) {
  if (!origin) return true; // Non-browser clients, curl, Render health checks
  const normalized = origin.replace(/\/+$/, '');
  if (allowedSet.has(normalized)) return true;

  // Allow Vercel preview deployments matching the project if FRONTEND_URL is a *.vercel.app origin
  for (const allowed of allowedSet) {
    if (allowed.startsWith('https://') && allowed.endsWith('.vercel.app')) {
      const projectPrefix = allowed.replace('https://', '').split('.')[0];
      if (
        normalized.startsWith(`https://${projectPrefix}`) &&
        normalized.endsWith('.vercel.app')
      ) {
        return true;
      }
    }
  }

  return false;
}

function createCorsMiddleware() {
  const allowedSet = getAllowedOrigins();

  return cors({
    origin(origin, callback) {
      if (isOriginAllowed(origin, allowedSet)) {
        return callback(null, true);
      }
      // Also allow localhost during explicit local testing if no production origins were configured
      if (!env.isProd && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
        return callback(null, true);
      }
      const err = new Error(`CORS policy blocked origin: ${origin}`);
      err.status = 403;
      err.code = 'CORS_ORIGIN_DENIED';
      return callback(err);
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: false,
    maxAge: 86400,
  });
}

module.exports = { createCorsMiddleware, getAllowedOrigins, isOriginAllowed };
