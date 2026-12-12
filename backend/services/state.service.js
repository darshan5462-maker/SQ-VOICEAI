const bookings = [];
const escalations = [];
const emergencies = [];

module.exports = {
  bookings,
  escalations,
  emergencies,
  getBookings() {
    return bookings;
  },
  addBooking(booking) {
    bookings.push(booking);
    return booking;
  },
  removeBookingByRef(ref) {
    const idx = bookings.findIndex((b) => b.ref === ref);
    if (idx === -1) return null;
    const [cancelled] = bookings.splice(idx, 1);
    return cancelled;
  },
  findBookingByRef(ref) {
    return bookings.find((b) => b.ref === ref) || null;
  },
  addEscalation(entry) {
    escalations.push(entry);
    return entry;
  },
  getEmergencies() {
    return emergencies;
  },
  addEmergency(entry) {
    emergencies.push(entry);
    return entry;
  },
};
