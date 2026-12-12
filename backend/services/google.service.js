const { google } = require('googleapis');
const { env } = require('../config/env');
const logger = require('../utils/logger');

async function writeToSheets(row) {
  if (!env.googleSheetsId || !env.googleServiceAccount) {
    return { ok: false, reason: 'not_configured' };
  }

  try {
    const creds = JSON.parse(env.googleServiceAccount);
    const auth = new google.auth.GoogleAuth({
      credentials: creds,
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });
    const sheets = google.sheets({ version: 'v4', auth });

    await sheets.spreadsheets.values.append({
      spreadsheetId: env.googleSheetsId,
      range: 'Sheet1!A:I',
      valueInputOption: 'USER_ENTERED',
      requestBody: {
        values: [
          [
            row.ref,
            row.patient,
            row.phone,
            row.day,
            row.time,
            row.doctor || row.doctor_name,
            row.service || row.specialty,
            row.urgency,
            new Date().toLocaleString('en-IN'),
          ],
        ],
      },
    });

    logger.info('[Sheets] Booking row appended', { ref: row.ref });
    return { ok: true };
  } catch (err) {
    logger.warn('[Sheets] Failed to append booking row', { error: err.message });
    return { ok: false, reason: err.message };
  }
}

module.exports = { writeToSheets };
