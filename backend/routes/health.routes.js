const express = require('express');
const { getHealth, getDebug } = require('../controllers/health.controller');
const { createRateLimiter } = require('../middleware/rate-limit');
const { env } = require('../config/env');

const router = express.Router();
const debugLimiter = createRateLimiter({ max: env.sensitiveRateLimitMax, keyPrefix: 'debug' });

router.get('/health', getHealth);
router.get('/debug', debugLimiter, getDebug);

module.exports = router;
