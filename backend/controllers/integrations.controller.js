const hospitalService = require('../services/hospital.service');
const stateService = require('../services/state.service');
const { sendNotification, getNotificationStatus } = require('../services/twilio.service');
const { cleanIndianPhone, isValidIndianMobile, maskPhone } = require('../utils/phone');
const logger = require('../utils/logger');

function getDistricts(req, res) {
  res.json(hospitalService.listDistricts());
}

function getHospitals(req, res) {
  res.json(
    hospitalService.searchHospitals({
      district: req.query.district,
      specialty: req.query.specialty,
      name: req.query.name,
      type: req.query.facility_type || req.query.type,
      keyword: req.query.keyword,
    })
  );
}

function getBookings(req, res) {
  res.json(stateService.getBookings());
}

function getEmergencies(req, res) {
  res.json(stateService.getEmergencies());
}

async function testSms(req, res, next) {
  try {
    const phone = req.query.phone;
    if (!phone) {
      return res.status(400).json({ error: 'Pass ?phone=9876543210' });
    }

    const cleaned = cleanIndianPhone(String(phone));
    if (!isValidIndianMobile(cleaned)) {
      return res.status(400).json({ error: 'Invalid 10-digit Indian mobile number' });
    }

    const result = await sendNotification({
      to: cleaned,
      message:
        'ShadowQuant Smart Clinic: This is a test SMS. If you received this, SMS is working correctly.',
    });

    const notif = getNotificationStatus();
    return res.json({
      phone_received: maskPhone(String(phone)),
      phone_cleaned: maskPhone(cleaned),
      twilio_set: notif.twilio,
      fast2sms_set: notif.fast2sms,
      result,
    });
  } catch (err) {
    return next(err);
  }
}

async function sendEmergencyContactSms(req, res, next) {
  try {
    const {
      contact_phone,
      contact_name,
      patient_name,
      patient_phone,
      symptoms,
      location,
      emergency_id,
    } = req.body;

    const msg = [
      `🚨 EMERGENCY ALERT — ${emergency_id || 'EMG'}`,
      '',
      `${patient_name || 'Patient'} needs immediate help.`,
      `Symptoms: ${symptoms || 'Critical medical emergency'}`,
      '',
      `📍 Location: ${location || 'Not shared'}`,
      `📞 Patient phone: ${patient_phone || 'Unknown'}`,
      '',
      'Emergency services (108) have been alerted.',
      `Please call ${patient_name || 'the patient'} immediately.`,
      '',
      '— ShadowQuant Smart Clinic',
    ].join('\n');

    logger.info('[EmgContact] Dispatching emergency contact SMS', {
      contact: contact_name || 'Emergency Contact',
      to: maskPhone(contact_phone),
    });

    const result = await sendNotification({ to: contact_phone, message: msg });
    res.json({ status: 'sent', contact: contact_name, result });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getDistricts,
  getHospitals,
  getBookings,
  getEmergencies,
  testSms,
  sendEmergencyContactSms,
};
