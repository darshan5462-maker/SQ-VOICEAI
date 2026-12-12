const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const hospitalService = require('../services/hospital.service');
const emergencyService = require('../services/emergency.service');
const { executeTool } = require('../services/tools.service');
const { createApp } = require('../app');

function startTestServer() {
  const app = createApp();
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

test('hospital service normalizes districts and searches hospitals', () => {
  assert.equal(hospitalService.normalizeDistrict('Bangalore'), 'bengaluru');
  assert.equal(hospitalService.normalizeDistrict('Shimoga'), 'shivamogga');
  assert.equal(hospitalService.normalizeDistrict('Mangalore'), 'dakshina_kannada');

  const blrCardio = hospitalService.searchHospitals({
    district: 'Bengaluru',
    specialty: 'Cardiology',
  });
  assert.ok(blrCardio.length >= 2);
  assert.ok(blrCardio.some((h) => h.name.includes('Manipal')));

  const districts = hospitalService.listDistricts();
  assert.equal(districts.length, 17);
});

test('urgency assessment classifies symptoms accurately', () => {
  const critical = emergencyService.assessUrgency('I have severe chest pain and cannot breathe');
  assert.equal(critical.urgency, 'critical');
  assert.equal(critical.action, 'emergency');

  const high = emergencyService.assessUrgency('I have a bad toothache');
  assert.equal(high.urgency, 'high');

  const low = emergencyService.assessUrgency('Routine annual checkup');
  assert.equal(low.urgency, 'low');
});

test('tools service executes booking, notification lookup, and cancellation', async () => {
  const booked = await executeTool('book_appointment', {
    patient_name: 'Test Patient',
    hospital_name: 'Sahyadri Narayana Multispeciality Hospital',
    doctor_name: 'Dr. Dinakar Babu',
    specialty: 'Cardiology',
    day: 'monday',
    time: '10:30',
  });
  assert.equal(booked.status, 'confirmed');
  assert.ok(booked.ref.startsWith('SQ-'));

  const cancelled = await executeTool('cancel_appointment', { ref: booked.ref });
  assert.equal(cancelled.status, 'cancelled');
});

test('Express API endpoints respond with expected contracts and security controls', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    // Health endpoint
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(healthRes.headers.get('x-frame-options'), 'DENY');
    const health = await healthRes.json();
    assert.equal(health.success, true);
    assert.equal(health.service, 'SQ VoiceAgent API');
    assert.equal(health.status, 'healthy');
    assert.equal(health.districts, 17);
    assert.equal(health.total_hospitals, 31);
    assert.equal(health.total_clinics, 7);
    assert.equal(typeof health.notifications.sms, 'boolean');

    // Districts endpoint
    const distRes = await fetch(`${baseUrl}/api/districts`);
    assert.equal(distRes.status, 200);
    const districts = await distRes.json();
    assert.equal(districts.length, 17);

    // Hospitals query endpoint
    const hospRes = await fetch(`${baseUrl}/api/hospitals?district=shivamogga&specialty=cardiology`);
    assert.equal(hospRes.status, 200);
    const hospitals = await hospRes.json();
    assert.ok(hospitals.length >= 1);

    // Bookings & emergencies endpoints
    const bookingsRes = await fetch(`${baseUrl}/api/bookings`);
    assert.equal(bookingsRes.status, 200);
    assert.ok(Array.isArray(await bookingsRes.json()));

    const emgRes = await fetch(`${baseUrl}/api/emergencies`);
    assert.equal(emgRes.status, 200);
    assert.ok(Array.isArray(await emgRes.json()));

    // Debug endpoint must never expose key prefixes or secrets
    const debugRes = await fetch(`${baseUrl}/api/debug`);
    assert.equal(debugRes.status, 200);
    const debugData = await debugRes.json();
    assert.equal('key_prefix' in debugData, false);

    // Validation check on /api/chat
    const badChatRes = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [] }),
    });
    assert.equal(badChatRes.status, 400);

    // Validation check on /api/emergency-contact-sms
    const badSmsRes = await fetch(`${baseUrl}/api/emergency-contact-sms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contact_phone: '123' }),
    });
    assert.equal(badSmsRes.status, 400);

    // Missing OpenAI key yields clean 503 on /api/realtime-token (unless OPENAI_API_KEY is set)
    if (!process.env.OPENAI_API_KEY) {
      const rtRes = await fetch(`${baseUrl}/api/realtime-token`, { method: 'POST' });
      assert.equal(rtRes.status, 503);
    }

    // Tool call endpoint
    const toolRes = await fetch(`${baseUrl}/api/tool-call`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'search_hospitals',
        arguments: JSON.stringify({ district: 'Mysuru', specialty: 'Neurology' }),
      }),
    });
    assert.equal(toolRes.status, 200);
    const toolData = await toolRes.json();
    assert.equal(toolData.status, 'ok');
    assert.ok(toolData.results.length >= 1);

    // Unknown route -> 404 JSON
    const notFoundRes = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(notFoundRes.status, 404);

    // Frontend static entry served in development
    const rootRes = await fetch(`${baseUrl}/`);
    assert.equal(rootRes.status, 200);
    const rootHtml = await rootRes.text();
    assert.ok(rootHtml.includes('ShadowQuant Smart Clinic'));

    const cssRes = await fetch(`${baseUrl}/css/variables.css`);
    assert.equal(cssRes.status, 200);
    const jsRes = await fetch(`${baseUrl}/js/app.js`);
    assert.equal(jsRes.status, 200);

    // CORS check: unauthorized origin blocked
    const corsBlockedRes = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://evil-site.example.com' },
    });
    assert.equal(corsBlockedRes.status, 403);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
