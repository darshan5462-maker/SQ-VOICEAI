/**
 * Centralized frontend configuration for ShadowQuant Smart Clinic.
 *
 * Production deployments (Vercel) communicate with the Render backend via API_BASE_URL.
 * You can override API_BASE_URL without editing this file by:
 *   1. Setting window.SQ_CONFIG = { API_BASE_URL: 'https://...' } before app.js loads, OR
 *   2. Setting <meta name="sq-api-base-url" content="https://..."> in index.html.
 */

const PRODUCTION_API_BASE_URL = 'https://sq-voiceagent-api.onrender.com';

function resolveApiBaseUrl() {
  const runtimeOverride = window.SQ_CONFIG?.API_BASE_URL;
  if (typeof runtimeOverride === 'string' && runtimeOverride.trim()) {
    return runtimeOverride.trim().replace(/\/+$/, '');
  }

  const metaTag = document.querySelector('meta[name="sq-api-base-url"]');
  const metaContent = metaTag?.getAttribute('content')?.trim();
  if (metaContent && !metaContent.includes('__API_BASE_URL__')) {
    return metaContent.replace(/\/+$/, '');
  }

  const { hostname, port } = window.location;
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    // Same-origin when served directly by Express on port 3000; otherwise target local backend.
    return port === '3000' || !port ? '' : 'http://localhost:3000';
  }

  return PRODUCTION_API_BASE_URL.replace(/\/+$/, '');
}

export const CONFIG = {
  get API_BASE_URL() {
    return resolveApiBaseUrl();
  },
  REQUEST_TIMEOUT_MS: 25000,
  OPENAI_REALTIME_CALLS_URL: 'https://api.openai.com/v1/realtime/calls',
  DEFAULT_REALTIME_MODEL: 'gpt-realtime',
};
