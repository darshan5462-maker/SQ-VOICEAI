const http = require('http');
const { env, validateEnv } = require('./config/env');
const { createApp } = require('./app');
const hospitalService = require('./services/hospital.service');
const logger = require('./utils/logger');

const envCheck = validateEnv();
for (const warning of envCheck.warnings) {
  logger.warn(`[Config] ${warning}`);
}
if (!envCheck.valid) {
  logger.error('[Config] Missing required environment variables', {
    missing: envCheck.missing,
  });
}

const app = createApp();
const server = http.createServer(app);

server.listen(env.port, env.host, () => {
  const stats = hospitalService.getDatabaseStats();
  logger.info('ShadowQuant Smart Clinic — Aria API started', {
    host: env.host,
    port: env.port,
    env: env.nodeEnv,
    districts: stats.districts,
    hospitals: stats.totalHospitals,
    clinics: stats.totalClinics,
    integrations: envCheck.integrations,
  });
});

function shutdown(signal) {
  logger.info(`Received ${signal}; shutting down gracefully`);
  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

module.exports = { server };
