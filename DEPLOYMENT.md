# Deployment Guide — Vercel (Frontend) & Render (Backend)

This project separates static frontend hosting (**Vercel**) from the Node.js/Express API server (**Render**).

---

## 1. Backend Deployment on Render

You can deploy either via the included `render.yaml` Blueprint or manually in the Render Dashboard.

### Option A: Render Dashboard (Manual Web Service)
1. Push your refactored repository to GitHub (`darshan5462-maker/SQ-VoiceAgent`).
2. In the **Render Dashboard**, click **New +** → **Web Service**.
3. Connect the GitHub repository `darshan5462-maker/SQ-VoiceAgent`.
4. Configure the service:
   - **Name**: `sq-voiceagent-api`
   - **Runtime**: `Node`
   - **Root Directory**: `.` (leave blank / repository root so `package.json` and `backend/` are both available)
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`

5. Add **Environment Variables** in Render:

| Variable | Required | Example / Value |
| :--- | :--- | :--- |
| `NODE_ENV` | Yes | `production` |
| `SERVE_FRONTEND` | Yes | `false` |
| `OPENAI_API_KEY` | Yes | `sk-...` |
| `FRONTEND_URL` | Yes | `https://sq-voice-agent.vercel.app` |
| `ALLOWED_ORIGINS` | Recommended | `https://sq-voice-agent.vercel.app` |
| `TWILIO_ACCOUNT_SID` | Optional | `AC...` |
| `TWILIO_AUTH_TOKEN` | Optional | `...` |
| `TWILIO_FROM_NUMBER` | Optional | `+1...` |
| `FAST2SMS_API_KEY` | Optional | `...` |
| `CLINIC_EMERGENCY_PHONE` | Optional | `9876543210` |
| `GOOGLE_SHEETS_ID` | Optional | `1BxiMVs0...` |
| `GOOGLE_SERVICE_ACCOUNT` | Optional | Single-line JSON credentials |

6. Deploy and copy your Render service URL, e.g.:
   `https://sq-voiceagent-api.onrender.com`

### Verify Render Backend
Open in your browser or run:
```bash
curl https://sq-voiceagent-api.onrender.com/api/health
```
Confirm `success: true`, `status: "healthy"`, and `openai_configured: true`.

---

## 2. Frontend Deployment on Vercel

1. In the **Vercel Dashboard**, open your `sq-voice-agent` project → **Settings** → **Build and Deployment**.
2. Set **Root Directory** to `frontend`.
3. Under **Environment Variables**, add:
   - **Name**: `API_BASE_URL`
   - **Value**: `https://sq-voiceagent-api.onrender.com` *(your exact Render URL, no trailing slash)*
4. `frontend/vercel.json` runs `node scripts/inject-config.js` during deploy, which injects `API_BASE_URL` into `<meta name="sq-api-base-url">` inside `frontend/index.html`.
   - *(Fallback: You can also set `PRODUCTION_API_BASE_URL` in `frontend/js/config.js` directly.)*
5. Trigger a redeploy on Vercel.

---

## 3. Production Testing Checklist

- [ ] **Render Health Check**: `GET https://<render-url>/api/health` returns `200 OK` with `"status": "healthy"`.
- [ ] **Render OpenAI Check**: `GET https://<render-url>/api/debug` returns `"openai_ok": true` without exposing keys.
- [ ] **CORS Verification**: Browser requests from `https://sq-voice-agent.vercel.app` succeed; unauthorized origins receive `403`.
- [ ] **Frontend Load**: Open `https://sq-voice-agent.vercel.app/` with DevTools Console & Network tabs open — zero 404s or CORS errors; `System status` displays `Server online · Voice AI active`.
- [ ] **Text Chat Fallback**: Click a Quick Scenario or send a text message — `/api/chat` returns a reply and logs tool calls (`search_hospitals`, `assess_urgency`).
- [ ] **WebRTC Voice Call**: Click the 📞 call button, grant microphone permission, speak in English/Hindi/Kannada — `/api/realtime-token` returns an ephemeral token, WebRTC connects, volume meter animates, barge-in interrupts AI speech, Mute/Unmute and End Call work cleanly.
- [ ] **Appointment Booking**: Book an appointment via voice or chat — booking appears in `Live booking feed` and SMS/Google Sheets triggers if configured.
- [ ] **Emergency Flow**: Describe severe chest pain — `trigger_emergency` activates the emergency overlay, renders Leaflet map + GPS coordinates, displays condition-specific first aid steps, and dispatches emergency contact SMS if configured.
- [ ] **Responsive Layout**: Verify layout at desktop (`1280px`), tablet (`768px`), and mobile (`375px`).

---

## 4. Troubleshooting

| Symptom | Likely Cause | Fix |
| :--- | :--- | :--- |
| `Unable to reach the backend server` in Vercel UI | `API_BASE_URL` not set or Render service sleeping/URL mismatch | Set `API_BASE_URL` in Vercel env vars (or update `PRODUCTION_API_BASE_URL` in `frontend/js/config.js`) and redeploy. |
| Browser shows `CORS policy blocked origin` | Vercel URL does not match Render `FRONTEND_URL` / `ALLOWED_ORIGINS` | Add your exact `https://...vercel.app` origin (no trailing `/`) to `ALLOWED_ORIGINS` on Render. |
| Call button fails with `503 OpenAI API key is not configured` | Missing `OPENAI_API_KEY` on Render | Set `OPENAI_API_KEY` in Render Environment Variables and restart. |
| Render cold start takes ~30–50s on free tier | Render free tier spins down after 15m inactivity | First request wakes the container; `/api/health` recovers automatically once awake. |
| Microphone permission error | Browser blocked mic or site not served over HTTPS | Ensure HTTPS (`vercel.app` or `localhost`) and allow microphone access in browser site settings. |
