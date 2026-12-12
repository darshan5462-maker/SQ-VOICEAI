const { env } = require('../config/env');
const logger = require('../utils/logger');

function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

function errorHandler(err, req, res, _next) {
  const status = err.status || err.statusCode || 500;
  const isServerError = status >= 500;

  if (err.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      error: 'Request payload is too large.',
    });
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      error: 'Malformed JSON request body.',
    });
  }

  logger.error(`${req.method} ${req.originalUrl} failed`, {
    status,
    code: err.code || 'INTERNAL_ERROR',
    message: err.message,
  });

  const safeMessage =
    isServerError && env.isProd
      ? 'An internal server error occurred. Please try again shortly.'
      : err.message || 'Internal server error';

  return res.status(status).json({
    success: false,
    error: safeMessage,
    ...(err.code ? { code: err.code } : {}),
  });
}

module.exports = { notFoundHandler, errorHandler };
