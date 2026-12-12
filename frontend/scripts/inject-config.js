/**
 * Optional Vercel build script: injects API_BASE_URL from Vercel Environment Variables
 * into frontend/index.html (<meta name="sq-api-base-url" content="...">) when defined.
 * Safe no-op if API_BASE_URL is not set.
 */
const fs = require('fs');
const path = require('path');

const apiBaseUrl = (process.env.API_BASE_URL || '').trim().replace(/\/+$/, '');
const indexPath = path.resolve(__dirname, '../index.html');

if (!apiBaseUrl) {
  console.log('[Vercel Build] API_BASE_URL not set; keeping default config.js behavior.');
  process.exit(0);
}

const html = fs.readFileSync(indexPath, 'utf8');
const updated = html.replace(
  /<meta name="sq-api-base-url" content="[^"]*"\s*\/?>/,
  `<meta name="sq-api-base-url" content="${apiBaseUrl}" />`
);

fs.writeFileSync(indexPath, updated, 'utf8');
console.log(`[Vercel Build] Injected API_BASE_URL=${apiBaseUrl} into index.html`);
