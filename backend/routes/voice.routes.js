const express = require('express');
const { createRealtimeToken } = require('../controllers/voice.controller');
const { createRateLimiter } = require('../middleware/rate-limit');
const { env } = require('../config/env');

const router = express.Router();
const voiceLimiter = createRateLimiter({ max: env.sensitiveRateLimitMax, keyPrefix: 'voice' });

router.post('/realtime-token', voiceLimiter, createRealtimeToken);

module.exports = router;
