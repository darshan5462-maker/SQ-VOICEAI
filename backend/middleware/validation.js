const { cleanIndianPhone, isValidIndianMobile } = require('../utils/phone');

function createValidationError(message) {
  const err = new Error(message);
  err.status = 400;
  err.code = 'VALIDATION_ERROR';
  return err;
}

function validateChatRequest(req, res, next) {
  const { messages } = req.body || {};
  if (!Array.isArray(messages) || messages.length === 0) {
    return next(createValidationError('messages array is required and must not be empty.'));
  }
  if (messages.length > 50) {
    return next(createValidationError('Conversation history exceeds maximum length of 50 messages.'));
  }

  for (const msg of messages) {
    if (!msg || typeof msg !== 'object') {
      return next(createValidationError('Each message must be an object.'));
    }
    if (!['user', 'assistant', 'tool'].includes(msg.role)) {
      return next(createValidationError('Invalid message role.'));
    }
    if (msg.role === 'user' && typeof msg.content !== 'string') {
      return next(createValidationError('User message content must be a string.'));
    }
    if (typeof msg.content === 'string' && msg.content.length > 4000) {
      return next(createValidationError('Message content exceeds 4000 characters.'));
    }
  }

  return next();
}

function validateToolCallRequest(req, res, next) {
  const { name, arguments: rawArgs } = req.body || {};
  if (!name || typeof name !== 'string' || !/^[a-z0-9_]{1,64}$/i.test(name)) {
    return next(createValidationError('Valid tool name is required.'));
  }
  if (
    rawArgs !== undefined &&
    typeof rawArgs !== 'string' &&
    (typeof rawArgs !== 'object' || rawArgs === null || Array.isArray(rawArgs))
  ) {
    return next(createValidationError('Tool arguments must be a JSON string or object.'));
  }
  return next();
}

function validateEmergencySmsRequest(req, res, next) {
  const { contact_phone } = req.body || {};
  if (!contact_phone || typeof contact_phone !== 'string') {
    return res.status(400).json({ error: 'contact_phone required' });
  }
  const cleaned = cleanIndianPhone(contact_phone);
  if (!isValidIndianMobile(cleaned)) {
    return next(createValidationError('Valid 10-digit contact_phone is required.'));
  }
  return next();
}

module.exports = {
  validateChatRequest,
  validateToolCallRequest,
  validateEmergencySmsRequest,
};
