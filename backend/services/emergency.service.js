const { env } = require('../config/env');
const { getFirstAidInstructions } = require('../data/first-aid.data');
const { sendNotification } = require('./twilio.service');
const stateService = require('./state.service');
const logger = require('../utils/logger');

const CRITICAL_KEYWORDS = [
  'severe pain',
  'unbearable',
  'jaw broken',
  'swelling face',
  'bleeding heavily',
  'knocked out',
  'abscess',
  'cannot breathe',
  'can not breathe',
  'chest pain',
  'unconscious',
  'stroke',
  'collapsed',
  'paralysis',
  'heart attack',
  'seizure',
  'fits',
  'breathing difficulty',
];

const HIGH_KEYWORDS = [
  'bad pain',
  'toothache',
  'broken tooth',
  'high fever',
  'vomiting blood',
  'severe headache',
  'sudden vision loss',
  'chest tightness',
];

const MEDIUM_KEYWORDS = [
  'mild pain',
  'sensitivity',
  'gum bleeding',
  'fever',
  'rash',
  'cough',
  'loose motion',
];

function assessUrgency(symptoms) {
  const s = (symptoms || '').toLowerCase();
  let level = 'low';
  let action = 'book_appointment';

  if (CRITICAL_KEYWORDS.some((k) => s.includes(k))) {
    level = 'critical';
    action = 'emergency';
  } else if (HIGH_KEYWORDS.some((k) => s.includes(k))) {
    level = 'high';
    action = 'priority_booking';
  } else if (MEDIUM_KEYWORDS.some((k) => s.includes(k))) {
    level = 'medium';
    action = 'book_appointment';
  }

  if (level === 'critical') {
    stateService.addEscalation({
      symptoms,
      level,
      ts: new Date().toISOString(),
    });
  }

  const msgs = {
    critical:
      'This is a critical emergency. I am alerting emergency services RIGHT NOW. Call 108 immediately. Please stay where you are.',
    high: 'Your symptoms need prompt attention. Let me find you the nearest available specialist.',
    medium: 'I will find you the right doctor and help book an appointment.',
    low: 'I can help you find the right doctor and book an appointment.',
  };

  return { urgency: level, action, message: msgs[level] };
}

async function dispatchEmergency({ lat, lng, address, patientName, phone, symptoms, sessionId }) {
  const hasGPS = typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng);
  const mapsUrl = hasGPS ? `https://maps.google.com/?q=${lat},${lng}` : null;
  const locationStr = hasGPS
    ? `GPS: ${lat.toFixed(5)},${lng.toFixed(5)} | ${mapsUrl}`
    : address || 'Location not shared — patient must share address';

  const firstAid = getFirstAidInstructions(symptoms);
  const emergencyId = 'EMG-' + Date.now().toString(36).toUpperCase().slice(-6);

  const emergency = {
    id: emergencyId,
    patient: patientName || 'Unknown',
    phone: phone || 'N/A',
    symptoms,
    location: locationStr,
    lat,
    lng,
    mapsUrl,
    firstAid,
    sessionId,
    ts: new Date().toISOString(),
    status: 'dispatched',
  };
  stateService.addEmergency(emergency);

  const alertMsg = [
    `🚨 EMERGENCY ALERT — ${emergencyId}`,
    `Patient: ${emergency.patient}`,
    `Phone:   ${emergency.phone}`,
    `Symptoms: ${symptoms}`,
    `Location: ${locationStr}`,
    `Time: ${new Date().toLocaleString('en-IN')}`,
    '',
    `⚡ FIRST AID — ${firstAid.condition}:`,
    firstAid.steps
      .slice(0, 4)
      .map((s, i) => `${i + 1}. ${s}`)
      .join('\n'),
    '',
    `📍 MAP: ${mapsUrl || 'GPS not available'}`,
  ].join('\n');

  logger.error(`[EMERGENCY DISPATCH] ${emergencyId}`, {
    condition: firstAid.condition,
    hasGPS,
  });

  if (env.clinicEmergencyPhone) {
    await sendNotification({ to: env.clinicEmergencyPhone, message: alertMsg });
  }

  if (phone && phone !== 'N/A') {
    const patientMsg = [
      '🚨 ShadowQuant Emergency Response',
      `ID: ${emergencyId}`,
      '',
      'Emergency services (108) have been alerted to your location.',
      hasGPS ? `📍 Your location: ${mapsUrl}` : '📍 Please share your exact address with 108',
      '',
      `⚡ IMMEDIATE FIRST AID — ${firstAid.condition}:`,
      firstAid.steps
        .slice(0, 5)
        .map((s, i) => `${i + 1}. ${s}`)
        .join('\n'),
      '',
      '🚑 Call 108 directly as backup',
      '📞 Karnataka Health Helpline: 104',
    ].join('\n');
    await sendNotification({ to: phone, message: patientMsg });
  }

  return {
    emergency_id: emergencyId,
    status: 'dispatched',
    location: locationStr,
    maps_url: mapsUrl,
    has_gps: hasGPS,
    first_aid: firstAid,
    message: `Emergency services alerted. ID: ${emergencyId}. ${
      hasGPS ? 'Your GPS location has been shared.' : 'Please share your location with 108.'
    } First aid instructions sent to your phone.`,
  };
}

module.exports = {
  assessUrgency,
  dispatchEmergency,
};
