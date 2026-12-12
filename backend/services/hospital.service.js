const { KARNATAKA_HOSPITALS } = require('../data/hospitals.data');

function normalizeDistrict(d) {
  if (!d) return null;
  return d
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[()]/g, '')
    .replace(/bengaluru_urban|bangalore/, 'bengaluru')
    .replace(/shimoga/, 'shivamogga')
    .replace(/belgaum/, 'belagavi')
    .replace(/gulbarga/, 'kalaburagi')
    .replace(/mangaluru|mangalore|dakshina_kannada/, 'dakshina_kannada')
    .replace(/hubli|hubballi|dharwad/, 'dharwad')
    .replace(/bellary/, 'ballari')
    .replace(/bijapur/, 'vijayapura')
    .replace(/coorg/, 'kodagu')
    .replace(/manipal|udupi/, 'udupi');
}

function searchHospitals({ district, specialty, name, type, keyword }) {
  const results = [];
  const dk = normalizeDistrict(district);

  for (const [key, data] of Object.entries(KARNATAKA_HOSPITALS)) {
    if (dk && !key.includes(dk) && !dk.includes(key)) continue;
    const all = [...(data.hospitals || []), ...(data.clinics || [])];
    for (const f of all) {
      let match = true;
      if (specialty) {
        const sp = specialty.toLowerCase();
        match =
          f.specialties?.some((s) => s.toLowerCase().includes(sp)) ||
          f.doctors?.some((d) => d.specialty?.toLowerCase().includes(sp));
      }
      if (name && match) {
        match = f.name.toLowerCase().includes(name.toLowerCase());
      }
      if (type && match) {
        match = f.type?.toLowerCase().includes(type.toLowerCase());
      }
      if (keyword && match) {
        const kw = keyword.toLowerCase();
        match =
          f.name.toLowerCase().includes(kw) ||
          f.specialties?.some((s) => s.toLowerCase().includes(kw)) ||
          f.doctors?.some(
            (d) => d.name?.toLowerCase().includes(kw) || d.specialty?.toLowerCase().includes(kw)
          );
      }
      if (match) {
        results.push({ ...f, district: data.district });
      }
    }
  }
  return results;
}

function getHospitalDetails({ hospital_id, hospital_name }) {
  const all = Object.values(KARNATAKA_HOSPITALS).flatMap((d) =>
    [...(d.hospitals || []), ...(d.clinics || [])].map((f) => ({ ...f, district: d.district }))
  );
  return (
    all.find(
      (f) =>
        (hospital_id && f.id === hospital_id) ||
        (hospital_name && f.name.toLowerCase().includes(hospital_name.toLowerCase()))
    ) || null
  );
}

function listDistricts() {
  return Object.values(KARNATAKA_HOSPITALS).map((d) => ({
    name: d.district,
    hospitals: (d.hospitals || []).length,
    clinics: (d.clinics || []).length,
  }));
}

function getDatabaseStats() {
  const values = Object.values(KARNATAKA_HOSPITALS);
  return {
    districts: Object.keys(KARNATAKA_HOSPITALS).length,
    totalHospitals: values.reduce((a, d) => a + (d.hospitals || []).length, 0),
    totalClinics: values.reduce((a, d) => a + (d.clinics || []).length, 0),
    districtNames: values.map((d) => d.district),
  };
}

module.exports = {
  normalizeDistrict,
  searchHospitals,
  getHospitalDetails,
  listDistricts,
  getDatabaseStats,
};
