# ShadowQuant Smart Clinic — SQ VoiceAgent

Autonomous healthcare voice AI receptionist (**Aria**) covering **17 Karnataka districts**, **31 hospitals**, and **7 clinics**, built with **OpenAI Realtime WebRTC**, **Express.js**, **Twilio / Fast2SMS**, **Google Sheets**, and **Leaflet + OpenStreetMap** emergency dispatch.

---

## Architecture Overview

- **Frontend (`frontend/`)**: Modular HTML5, CSS3, and ES6+ Vanilla JavaScript deployed as a static site on **Vercel**.
- **Backend (`backend/`)**: Modular Express.js REST API deployed on **Render**, handling OpenAI Realtime ephemeral session minting, GPT-4o chat fallback, hospital search/triage/booking tools, SMS notifications, and Google Sheets sync.
- **Security**: Permanent API keys (`OPENAI_API_KEY`, `TWILIO_AUTH_TOKEN`, `GOOGLE_SERVICE_ACCOUNT`) remain strictly on the backend. The browser receives only short-lived ephemeral OpenAI Realtime tokens for WebRTC SDP negotiation.

---

## Project Structure

```text
SQ-VoiceAgent/
├── frontend/
│   ├── index.html                  # Semantic entry page
│   ├── vercel.json                 # Vercel static deployment & security headers
│   ├── scripts/
│   │   └── inject-config.js        # Optional build-time API_BASE_URL injection
│   ├── css/
│   │   ├── variables.css           # Design tokens (colors, typography, shadows)
│   │   ├── main.css                # Base resets & shared utilities
│   │   ├── layout.css              # Topbar, grid layout, statusbar
│   │   ├── components.css          # Orb, transcript, cards, feeds, settings, toast
│   │   ├── emergency.css           # Full-screen emergency modal & map styling
│   │   ├── animations.css          # Keyframes & state transitions
│   │   └── responsive.css          # Tablet & mobile breakpoints
│   └── js/
│       ├── config.js               # Environment-aware API_BASE_URL config
│       ├── app.js                  # Application bootstrap & event bindings
│       ├── api/
│       │   └── api-client.js       # Centralized Fetch API client with timeouts
│       ├── voice/
│       │   ├── voice-agent.js      # Voice & text orchestration
│       │   ├── audio-manager.js    # Mic permissions, mute/unmute, audio analyser
│       │   ├── webrtc-manager.js   # RTCPeerConnection & oai-events DataChannel
│       │   └── conversation-manager.js # Call states, counters, language & barge-in
│       ├── components/
│       │   ├── emergency-overlay.js # Leaflet map, first-aid steps, auto-SMS/dial
│       │   ├── settings-panel.js   # localStorage emergency settings & GPS row
│       │   └── status-panel.js     # System status, tool log, bookings feed
│       ├── ui/
│       │   ├── dom-helpers.js      # Safe DOM accessors
│       │   ├── toast.js            # Toast notification controller
│       │   └── transcript-ui.js    # Safe message rendering & typing indicator
│       └── utils/
│           ├── formatters.js       # HTML escaping, phone & time formatters
│           ├── geolocation.js      # Continuous browser GPS watch
│           └── language.js         # EN / हिंदी / ಕನ್ನಡ language detection
│
├── backend/
│   ├── server.js                   # HTTP server bootstrap & graceful shutdown
│   ├── app.js                      # Express app assembly & middleware pipeline
│   ├── config/
│   │   ├── env.js                  # Environment loading & validation
│   │   └── cors.js                 # Origin-restricted CORS configuration
│   ├── data/
│   │   ├── hospitals.data.js       # Karnataka district-wise hospital & clinic data
│   │   └── first-aid.data.js       # Symptom-specific emergency first-aid protocols
│   ├── routes/
│   │   ├── health.routes.js        # /api/health, /api/debug
│   │   ├── voice.routes.js         # /api/realtime-token
│   │   ├── ai.routes.js            # /api/chat, /api/tool-call
│   │   └── integrations.routes.js  # /api/districts, /api/hospitals, /api/bookings, SMS
│   ├── controllers/
│   │   ├── health.controller.js
│   │   ├── voice.controller.js
│   │   ├── ai.controller.js
│   │   └── integrations.controller.js
│   ├── services/
│   │   ├── openai.service.js       # Ephemeral Realtime sessions & GPT-4o agent loop
│   │   ├── tools.service.js        # AI function schemas & tool execution
│   │   ├── hospital.service.js     # District normalization & search engine
│   │   ├── emergency.service.js    # Urgency assessment & emergency dispatch
│   │   ├── twilio.service.js       # Twilio & Fast2SMS notification dispatcher
│   │   ├── google.service.js       # Google Sheets booking append integration
│   │   └── state.service.js        # In-memory bookings, escalations & emergencies
│   ├── middleware/
│   │   ├── security.js             # Security response headers
│   │   ├── rate-limit.js           # Per-IP sliding-window rate limiting
│   │   ├── validation.js           # Request payload validation
│   │   └── error-handler.js        # 404 & centralized safe error responses
│   └── utils/
│       ├── logger.js               # Structured non-secret logger
│       └── phone.js                # Indian mobile cleaning, E.164 & masking
│
├── .env.example
├── .gitignore
├── package.json
├── render.yaml
├── README.md
└── DEPLOYMENT.md
```

---

## Local Setup

### Prerequisites
- Node.js `>= 18.0.0` (tested with Node `v24.13.0`)
- An OpenAI API key with access to `gpt-4o` and `gpt-realtime`

### Steps

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Create environment file**:
   ```bash
   cp .env.example .env
   ```
   Set `OPENAI_API_KEY` in `.env` (and optional Twilio / Fast2SMS / Google Sheets variables).

3. **Start the application**:
   ```bash
   npm start
   ```
   For development auto-reload:
   ```bash
   npm run dev
   ```

4. **Open in browser**:
   Visit `http://localhost:3000`. In development (`SERVE_FRONTEND=true`), Express serves `frontend/` directly on the same origin as `/api/*`.

---

## API Endpoint Documentation

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health check, integration flags, and hospital database counts. |
| `GET` | `/api/debug` | Verifies OpenAI API connectivity without exposing secrets. |
| `POST` | `/api/realtime-token` | Mints an ephemeral OpenAI Realtime session secret for WebRTC. |
| `POST` | `/api/chat` | Text chat endpoint using GPT-4o with automatic tool-calling loop. |
| `POST` | `/api/tool-call` | Executes a backend AI tool (`search_hospitals`, `assess_urgency`, `trigger_emergency`, `book_appointment`, etc.). |
| `GET` | `/api/districts` | Lists all covered Karnataka districts with hospital and clinic counts. |
| `GET` | `/api/hospitals` | Searches hospitals/clinics by `district`, `specialty`, `name`, `facility_type`, or `keyword`. |
| `GET` | `/api/bookings` | Lists confirmed appointments in the current server session. |
| `GET` | `/api/emergencies` | Lists dispatched emergency events in the current server session. |
| `GET` | `/api/test-sms?phone=9876543210` | Dispatches a test SMS via Twilio or Fast2SMS. |
| `POST` | `/api/emergency-contact-sms` | Sends an emergency GPS alert SMS to the patient's saved emergency contact. |

### `GET /api/health` Example Response

```json
{
  "success": true,
  "service": "SQ VoiceAgent API",
  "status": "healthy",
  "agent": "Aria",
  "system": "ShadowQuant Smart Clinic — Karnataka",
  "environment": "production",
  "districts": 17,
  "total_hospitals": 31,
  "total_clinics": 7,
  "model": "gpt-4o-realtime",
  "openai_configured": true,
  "google_sheets_configured": false,
  "notifications": {
    "sms": true,
    "twilio": true,
    "fast2sms": false
  }
}
```
