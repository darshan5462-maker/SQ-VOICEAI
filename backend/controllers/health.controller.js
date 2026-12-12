const { env } = require('../config/env');
const hospitalService = require('../services/hospital.service');
const { getNotificationStatus } = require('../services/twilio.service');
const { testOpenAIConnection } = require('../services/openai.service');

function getHealth(req, res) {
  const dbStats = hospitalService.getDatabaseStats();
  const notif = getNotificationStatus();

  res.json({
    success: true,
    service: 'SQ VoiceAgent API',
    status: 'healthy',
    agent: 'Aria',
    system: 'ShadowQuant Smart Clinic — Karnataka',
    environment: env.nodeEnv,
    districts: dbStats.districts,
    total_hospitals: dbStats.totalHospitals,
    total_clinics: dbStats.totalClinics,
    model: 'gpt-4o-realtime',
    realtime_model: env.openaiRealtimeModel,
    openai_configured: Boolean(env.openaiApiKey),
    google_sheets_configured: Boolean(env.googleSheetsId && env.googleServiceAccount),
    notifications: notif,
    timestamp: new Date().toISOString(),
  });
}

async function getDebug(req, res, next) {
  try {
    const results = await testOpenAIConnection();
    res.json({
      success: true,
      environment: env.nodeEnv,
      ...results,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getHealth, getDebug };
