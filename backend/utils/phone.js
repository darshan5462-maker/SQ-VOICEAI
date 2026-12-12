function cleanIndianPhone(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw.replace(/\D/g, '').slice(-10);
}

function isValidIndianMobile(phone10) {
  return /^[6-9]\d{9}$/.test(phone10) || /^\d{10}$/.test(phone10);
}

function toE164India(phone10) {
  return `+91${phone10}`;
}

function maskPhone(raw) {
  const cleaned = cleanIndianPhone(String(raw || ''));
  if (cleaned.length < 4) return '***';
  return `******${cleaned.slice(-4)}`;
}

module.exports = {
  cleanIndianPhone,
  isValidIndianMobile,
  toE164India,
  maskPhone,
};
