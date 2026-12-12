const { KARNATAKA_HOSPITALS } = require('../data/hospitals.data');
const hospitalService = require('./hospital.service');
const emergencyService = require('./emergency.service');
const { sendNotification } = require('./twilio.service');
const { writeToSheets } = require('./google.service');
const stateService = require('./state.service');

const FUNCTIONS = [
  {
    name: 'search_hospitals',
    description:
      'Search hospitals and clinics across Karnataka by district, specialty, doctor name, or keyword. Use for ANY query about hospitals, doctors, or medical services in Karnataka.',
    parameters: {
      type: 'object',
      properties: {
        district: {
          type: 'string',
          description:
            'Karnataka district: Bengaluru, Mysuru, Shivamogga, Mangaluru, Hubballi, Belagavi, Kalaburagi, Davangere, Hassan, Ballari, Raichur, Udupi, Bidar, Vijayapura, Kodagu, Chitradurga, Tumakuru',
        },
        specialty: {
          type: 'string',
          description:
            'Medical specialty: Cardiology, Neurology, Orthopaedics, Gynaecology, Paediatrics, Oncology, General Medicine, Dental, ENT, etc.',
        },
        hospital_name: { type: 'string' },
        facility_type: {
          type: 'string',
          description: 'government, private, teaching, super-specialty, clinic',
        },
        keyword: { type: 'string' },
      },
    },
  },
  {
    name: 'get_hospital_details',
    description: 'Get full details of a specific hospital.',
    parameters: {
      type: 'object',
      properties: {
        hospital_id: { type: 'string' },
        hospital_name: { type: 'string' },
      },
    },
  },
  {
    name: 'list_districts',
    description: 'List all Karnataka districts with hospital data.',
    parameters: {
      type: 'object',
      properties: {
        dummy: { type: 'string', description: 'Not needed, pass empty string' },
      },
    },
  },
  {
    name: 'assess_urgency',
    description:
      'Assess urgency of patient symptoms. ALWAYS call first when patient describes any medical problem.',
    parameters: {
      type: 'object',
      properties: {
        symptoms: { type: 'string' },
      },
      required: ['symptoms'],
    },
  },
  {
    name: 'trigger_emergency',
    description:
      'IMMEDIATELY dispatch emergency services when urgency is CRITICAL. Do NOT wait for confirmation.',
    parameters: {
      type: 'object',
      properties: {
        patient_name: { type: 'string' },
        phone: { type: 'string' },
        symptoms: { type: 'string' },
        lat: { type: 'number' },
        lng: { type: 'number' },
        address: { type: 'string' },
        session_id: { type: 'string' },
      },
      required: ['symptoms'],
    },
  },
  {
    name: 'book_appointment',
    description:
      'Book a medical appointment at any Karnataka hospital. Collect: patient name, phone, hospital, doctor, day, time, specialty.',
    parameters: {
      type: 'object',
      properties: {
        patient_name: { type: 'string' },
        phone: { type: 'string' },
        hospital_name: { type: 'string' },
        doctor_name: { type: 'string' },
        specialty: { type: 'string' },
        day: { type: 'string' },
        time: { type: 'string' },
        urgency: { type: 'string', enum: ['routine', 'high', 'critical'] },
      },
      required: ['patient_name', 'hospital_name', 'day', 'specialty'],
    },
  },
  {
    name: 'send_booking_notification',
    description: 'Send SMS confirmation to patient.',
    parameters: {
      type: 'object',
      properties: {
        ref: { type: 'string' },
        phone: { type: 'string' },
      },
      required: ['ref'],
    },
  },
  {
    name: 'cancel_appointment',
    description: 'Cancel an existing appointment.',
    parameters: {
      type: 'object',
      properties: {
        ref: { type: 'string' },
      },
      required: ['ref'],
    },
  },
];

async function executeTool(name, args = {}) {
  if (name === 'search_hospitals') {
    const results = hospitalService.searchHospitals({
      district: args.district,
      specialty: args.specialty,
      name: args.hospital_name,
      type: args.facility_type,
      keyword: args.keyword,
    });
    if (!results.length) {
      return {
        status: 'no_results',
        message: `No hospitals found. Available districts: ${Object.values(KARNATAKA_HOSPITALS)
          .map((d) => d.district)
          .join(', ')}`,
      };
    }
    const formatted = results.slice(0, 5).map((h) => ({
      name: h.name,
      district: h.district,
      type: h.type,
      address: h.address,
      phone: h.phone,
      emergency_phone: h.emergency_phone,
      beds: h.beds,
      accreditation: h.accreditation,
      specialties: h.specialties,
      top_doctors: (h.doctors || [])
        .slice(0, 4)
        .map(
          (d) =>
            `${d.name} — ${d.specialty}${d.qualification ? ' (' + d.qualification + ')' : ''}, ${
              d.experience
            }`
        ),
      opd_hours: h.opd_hours,
      facilities: h.facilities,
    }));
    return {
      status: 'ok',
      count: results.length,
      results: formatted,
      message: `Found ${results.length} match(es). Top ${formatted.length} shown.`,
    };
  }

  if (name === 'get_hospital_details') {
    const match = hospitalService.getHospitalDetails({
      hospital_id: args.hospital_id,
      hospital_name: args.hospital_name,
    });
    if (!match) return { status: 'not_found', message: 'Hospital not found.' };
    return { status: 'ok', hospital: match };
  }

  if (name === 'list_districts') {
    return {
      status: 'ok',
      total_districts: Object.keys(KARNATAKA_HOSPITALS).length,
      districts: hospitalService.listDistricts(),
    };
  }

  if (name === 'assess_urgency') {
    return emergencyService.assessUrgency(args.symptoms);
  }

  if (name === 'trigger_emergency') {
    return await emergencyService.dispatchEmergency({
      lat: args.lat,
      lng: args.lng,
      address: args.address,
      patientName: args.patient_name,
      phone: args.phone,
      symptoms: args.symptoms,
      sessionId: args.session_id,
    });
  }

  if (name === 'book_appointment') {
    const day = (args.day || '').toLowerCase();
    const ref = 'SQ-' + Date.now().toString(36).toUpperCase().slice(-6);
    const booking = {
      ref,
      patient: args.patient_name,
      phone: args.phone || 'N/A',
      hospital: args.hospital_name || 'Walk-in',
      day,
      time: args.time || '09:00',
      doctor: args.doctor_name || 'Available Doctor',
      specialty: args.specialty || 'General',
      urgency: args.urgency || 'routine',
      bookedAt: new Date().toISOString(),
    };
    stateService.addBooking(booking);
    await writeToSheets(booking);

    let notifStatus = 'no_phone';
    if (args.phone && args.phone !== 'N/A') {
      const nResult = await sendNotification({
        to: args.phone,
        message: `✅ Appointment Confirmed — ShadowQuant Smart Clinic\nRef: ${ref}\nPatient: ${
          args.patient_name
        }\n${day.charAt(0).toUpperCase() + day.slice(1)} at ${args.time || '09:00'}\nHospital: ${
          args.hospital_name || 'As discussed'
        }\nDoctor: ${args.doctor_name || 'Available'}\nSpecialty: ${
          args.specialty || 'General'
        }\nEmergency: 108 | Helpline: 104`,
      });
      notifStatus =
        Object.keys(nResult)
          .filter((k) => nResult[k] === 'sent')
          .join(', ') || 'logged';
    }

    return {
      status: 'confirmed',
      ref,
      hospital: args.hospital_name,
      doctor: args.doctor_name,
      day: args.day,
      time: args.time || '09:00',
      notification_sent: notifStatus,
      message: `Appointment confirmed! Reference: ${ref}. ${args.patient_name} booked with ${
        args.doctor_name || 'available doctor'
      } at ${args.hospital_name} on ${args.day} at ${
        args.time || '09:00'
      }. Confirmation sent via ${notifStatus}.`,
    };
  }

  if (name === 'send_booking_notification') {
    const b = stateService.findBookingByRef(args.ref);
    if (!b) return { status: 'not_found', message: 'Booking reference not found.' };
    const phone = args.phone || b.phone;
    if (!phone || phone === 'N/A') return { status: 'no_phone', message: 'No phone number.' };

    const msg = `✅ Appointment — ShadowQuant Smart Clinic\nRef: ${b.ref} | ${b.patient}\n${b.day} at ${b.time}\n${b.hospital} | ${b.doctor}\nEmergency: 108`;
    const result = await sendNotification({ to: phone, message: msg });
    return {
      status: 'sent',
      channel_used:
        Object.keys(result)
          .filter((k) => result[k] === 'sent')
          .join(', ') || 'logged',
    };
  }

  if (name === 'cancel_appointment') {
    const cancelled = stateService.removeBookingByRef(args.ref);
    if (!cancelled) return { status: 'not_found', message: `No booking with ref ${args.ref}.` };
    if (cancelled.phone !== 'N/A') {
      await sendNotification({
        to: cancelled.phone,
        message: `❌ Appointment Cancelled — Ref: ${args.ref}. To rebook: 104 (Karnataka Health Helpline)`,
      });
    }
    return {
      status: 'cancelled',
      message: `Booking ${args.ref} for ${cancelled.patient} cancelled.`,
    };
  }

  return { status: 'error', message: 'Unknown tool.' };
}

module.exports = {
  FUNCTIONS,
  executeTool,
};
