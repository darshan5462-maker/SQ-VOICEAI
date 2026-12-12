const openaiService = require('../services/openai.service');
const { executeTool } = require('../services/tools.service');
const logger = require('../utils/logger');

async function chat(req, res, next) {
  try {
    const { messages } = req.body;
    const result = await openaiService.runChatCompletion(messages);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function toolCall(req, res, next) {
  try {
    const { name, arguments: argsStr } = req.body;
    let args = {};
    try {
      args = typeof argsStr === 'string' ? JSON.parse(argsStr) : argsStr || {};
    } catch {
      args = {};
    }
    logger.info(`[Tool] Executing ${name}`, { argKeys: Object.keys(args) });
    const result = await executeTool(name, args);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { chat, toolCall };
