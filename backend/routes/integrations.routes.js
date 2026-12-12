const express = require('express');
const {
  getDistricts,
  getHospitals,
  getBookings,
  getEmergencies,
  testSms,
  sendEmergencyContactSms,
} = require('../controllers/integrations.controller');
const { validateEmergencySmsRequest } = require('../middleware/validation');
const { createRateLimiter } = require('../middleware/rate-limit');
const { env } = require('../config/env');

const router = express.Router();
const smsLimiter = createRateLimiter({ max: 10, keyPrefix: 'sms' });

router.get('/districts', getDistricts);
router.get('/hospitals', getHospitals);
router.get('/bookings', getBookings);
router.get('/emergencies', getEmergencies);
router.get('/test-sms', smsLimiter, testSms);
router.post('/emergency-contact-sms', smsLimiter, validateEmergencySmsRequest, sendEmergencyContactSms);

module.exports = router;
