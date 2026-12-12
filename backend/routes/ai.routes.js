const express = require('express');
const { chat, toolCall } = require('../controllers/ai.controller');
const { validateChatRequest, validateToolCallRequest } = require('../middleware/validation');
const { createRateLimiter } = require('../middleware/rate-limit');
const { env } = require('../config/env');

const router = express.Router();
const aiLimiter = createRateLimiter({ max: env.sensitiveRateLimitMax, keyPrefix: 'ai' });

router.post('/chat', aiLimiter, validateChatRequest, chat);
router.post('/tool-call', validateToolCallRequest, toolCall);

module.exports = router;
