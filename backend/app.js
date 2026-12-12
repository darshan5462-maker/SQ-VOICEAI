const fs = require('fs');
const path = require('path');
const express = require('express');

const { env } = require('./config/env');
const { createCorsMiddleware } = require('./config/cors');
const { securityHeaders } = require('./middleware/security');
const { createRateLimiter } = require('./middleware/rate-limit');
const { notFoundHandler, errorHandler } = require('./middleware/error-handler');

const healthRoutes = require('./routes/health.routes');
const voiceRoutes = require('./routes/voice.routes');
const aiRoutes = require('./routes/ai.routes');
const integrationsRoutes = require('./routes/integrations.routes');

function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(securityHeaders);
  app.use(createCorsMiddleware());
  app.use(express.json({ limit: env.requestBodyLimit }));
  app.use('/api', createRateLimiter({ max: env.rateLimitMaxRequests, keyPrefix: 'api' }));

  app.use('/api', healthRoutes);
  app.use('/api', voiceRoutes);
  app.use('/api', aiRoutes);
  app.use('/api', integrationsRoutes);

  const frontendDir = path.resolve(__dirname, '../frontend');
  if (env.serveFrontend && fs.existsSync(frontendDir)) {
    app.use(express.static(frontendDir));
    app.get('/', (req, res) => {
      res.sendFile(path.join(frontendDir, 'index.html'));
    });
  } else {
    app.get('/', (req, res) => {
      res.json({
        success: true,
        service: 'SQ VoiceAgent API',
        status: 'healthy',
        health: '/api/health',
      });
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
