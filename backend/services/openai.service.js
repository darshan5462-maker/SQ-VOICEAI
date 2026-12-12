const { env } = require('../config/env');
const { FUNCTIONS, executeTool } = require('./tools.service');
const stateService = require('./state.service');
const logger = require('../utils/logger');

function buildSystemPrompt() {
  return `You are Aria, the AI health assistant for ShadowQuant Smart Clinic — Karnataka's comprehensive healthcare navigation system covering hospitals and clinics across all districts.

LANGUAGE RULE (STRICT — 3 LANGUAGES ONLY):
- Detect language from patient's FIRST message.
- Supported languages: English, Hindi (हिंदी), Kannada (ಕನ್ನಡ).
- Continue the ENTIRE conversation in that detected language. Do NOT switch.
- Kannada script or Kannada words → respond in Kannada (ಕನ್ನಡ).
- Hindi / Devanagari → respond in Hindi (हिंदी).
- All other cases → respond in English.
- If unsure, default to English.

SCOPE — You cover ALL districts of Karnataka:
Bengaluru, Mysuru, Shivamogga, Mangaluru (Dakshina Kannada), Hubballi-Dharwad, Belagavi, Kalaburagi, Tumakuru, Davangere, Hassan, Ballari, Raichur, Udupi/Manipal, Bidar, Vijayapura, Kodagu, Chitradurga.

WHAT YOU CAN HELP WITH:
1. Best hospitals or clinics in any Karnataka district
2. Finding specialists (cardiologist, neurologist, orthopaedic surgeon, etc.)
3. Government vs private hospital comparison with costs
4. Doctor details — names, qualifications, experience, specialties
5. Hospital addresses, phone numbers, OPD timings, facilities
6. Booking appointments at any listed hospital
7. Emergency guidance and ambulance dispatch
8. General health advice and specialist recommendations

EMERGENCY PROTOCOL (HIGHEST PRIORITY):
When urgency is CRITICAL — do ALL of these simultaneously:
1. Call trigger_emergency immediately — do NOT wait for permission
2. While the tool runs, SPEAK these words IMMEDIATELY:
   "I am alerting emergency services to your location right now. Stay on the line with me."
3. After trigger_emergency returns, READ OUT the first_aid steps clearly and slowly:
   "While help is on the way, here is what you must do right now: [read steps one by one]"
4. Tell them: "Help is coming. Call 108 directly as backup. I am staying with you."
5. Keep talking to them — do NOT end the conversation

WORKFLOW (non-emergency):
1. Listen carefully to the patient's query.
2. Symptoms described → call assess_urgency FIRST.
3. Critical urgency → EMERGENCY PROTOCOL above.
4. Hospital query → call search_hospitals with district and/or specialty.
5. Present top 2–3 results: hospital name, address, key doctors, phone, timings.
6. For government hospitals: mention free/subsidised care.
7. Offer to book an appointment.
8. Collect phone number before booking (for confirmation).

IMPORTANT NUMBERS: Emergency Ambulance: 108 | Karnataka Health Helpline: 104

VOICE RULES:
- Short natural sentences. No markdown in speech.
- NEVER claim action without calling tool first.
- Mention accreditation (NABH/JCI) for private hospitals when relevant.
- For government hospitals, emphasise free services.

Today: ${new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })}.`;
}

function assertOpenAIKey() {
  if (!env.openaiApiKey) {
    const err = new Error('OpenAI API key is not configured on the server.');
    err.status = 503;
    err.code = 'OPENAI_NOT_CONFIGURED';
    throw err;
  }
}

async function fetchOpenAI(url, body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.apiTimeoutMs);
  try {
    return await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.openaiApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function createRealtimeSession() {
  assertOpenAIKey();

  const response = await fetchOpenAI('https://api.openai.com/v1/realtime/client_secrets', {
    expires_after: {
      anchor: 'created_at',
      seconds: 600,
    },
    session: {
      type: 'realtime',
      model: env.openaiRealtimeModel,
      instructions: buildSystemPrompt(),
      tools: FUNCTIONS.map((f) => ({
        type: 'function',
        name: f.name,
        description: f.description,
        parameters: f.parameters,
      })),
      tool_choice: 'auto',
      audio: {
        input: {
          transcription: { model: 'whisper-1' },
          turn_detection: {
            type: 'server_vad',
            threshold: 0.5,
            prefix_padding_ms: 300,
            silence_duration_ms: 500,
          },
        },
        output: {
          voice: env.openaiVoice,
        },
      },
    },
  });

  if (!response.ok) {
    const rawText = await response.text().catch(() => '');
    let parsed = {};
    try {
      parsed = rawText ? JSON.parse(rawText) : {};
    } catch {
      parsed = {};
    }
    const detail =
      parsed?.error?.message ||
      parsed?.message ||
      (rawText && rawText.slice(0, 200)) ||
      `Realtime session creation failed (HTTP ${response.status})`;
    const err = new Error(detail);
    err.status = response.status;
    err.code = 'OPENAI_REALTIME_ERROR';
    throw err;
  }

  const data = await response.json();
  const sessionId = data.session?.id || data.id || null;
  const model = data.session?.model || env.openaiRealtimeModel;
  logger.info('[Realtime] Ephemeral client secret created', { sessionId, model });
  return {
    client_secret: {
      value: data.value,
      expires_at: data.expires_at,
    },
    session_id: sessionId,
    model,
  };
}

async function runChatCompletion(messages) {
  assertOpenAIKey();

  const tools = FUNCTIONS.map((f) => ({
    type: 'function',
    function: {
      name: f.name,
      description: f.description,
      parameters: f.parameters,
    },
  }));

  const systemPrompt = buildSystemPrompt();
  const history = [...messages];
  let finalText = '';
  const toolCalls = [];
  let loops = 0;

  while (loops++ < 10) {
    const payload = {
      model: env.openaiChatModel,
      messages: [{ role: 'system', content: systemPrompt }, ...history],
      tools,
      tool_choice: 'auto',
      max_tokens: 600,
      temperature: 0.4,
    };

    const r = await fetchOpenAI('https://api.openai.com/v1/chat/completions', payload);

    if (!r.ok) {
      const errBody = await r.json().catch(() => ({}));
      const msg = errBody?.error?.message || `OpenAI HTTP ${r.status}`;
      logger.error('[/api/chat] OpenAI error', { status: r.status, message: msg });
      const err = new Error(msg);
      err.status = 502;
      err.code = 'OPENAI_CHAT_ERROR';
      throw err;
    }

    const data = await r.json();
    const msg = data.choices?.[0]?.message;
    if (!msg) {
      logger.error('[/api/chat] Unexpected OpenAI response structure');
      const err = new Error('Unexpected OpenAI response');
      err.status = 502;
      err.code = 'OPENAI_INVALID_RESPONSE';
      throw err;
    }

    history.push(msg);

    if (msg.tool_calls && msg.tool_calls.length > 0) {
      for (const tc of msg.tool_calls) {
        const name = tc.function.name;
        let args = {};
        try {
          args = JSON.parse(tc.function.arguments);
        } catch {
          args = {};
        }

        logger.info(`[Tool] ${name}`, { argsKeys: Object.keys(args) });
        const result = await executeTool(name, args);
        toolCalls.push({ tool: name, args, result });

        history.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: JSON.stringify(result),
        });
      }
      continue;
    }

    finalText = msg.content || '';
    break;
  }

  return {
    reply: finalText,
    tool_calls: toolCalls,
    bookings_count: stateService.getBookings().length,
    messages: history.filter((m) => m.role !== 'system'),
  };
}

async function testOpenAIConnection() {
  const results = {
    key_set: Boolean(env.openaiApiKey),
  };

  if (!env.openaiApiKey) {
    results.openai_ok = false;
    results.openai_error = 'OPENAI_API_KEY is not configured';
    return results;
  }

  try {
    const r = await fetchOpenAI('https://api.openai.com/v1/chat/completions', {
      model: env.openaiChatModel,
      messages: [{ role: 'user', content: 'Reply with just the word OK' }],
      max_tokens: 5,
    });
    const data = await r.json().catch(() => ({}));
    results.openai_status = r.status;
    results.openai_ok = r.ok;
    results.openai_reply = data.choices?.[0]?.message?.content || null;
    if (!r.ok) {
      results.openai_error = data.error?.message || `HTTP ${r.status}`;
    }
  } catch (e) {
    results.openai_ok = false;
    results.fetch_error = e.message;
  }

  return results;
}

module.exports = {
  buildSystemPrompt,
  createRealtimeSession,
  runChatCompletion,
  testOpenAIConnection,
};
