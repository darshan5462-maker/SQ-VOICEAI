const openaiService = require('../services/openai.service');

async function createRealtimeToken(req, res, next) {
  try {
    const session = await openaiService.createRealtimeSession();
    res.json({
      client_secret: session.client_secret,
      session_id: session.session_id,
      model: session.model,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { createRealtimeToken };
