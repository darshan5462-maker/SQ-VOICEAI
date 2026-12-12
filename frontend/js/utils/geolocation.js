export class GeolocationTracker {
  constructor({ onUpdate, onStatus } = {}) {
    this.lat = null;
    this.lng = null;
    this.accuracy = null;
    this.watchId = null;
    this.onUpdate = onUpdate || (() => {});
    this.onStatus = onStatus || (() => {});
  }

  start() {
    if (!navigator.geolocation) {
      this.onStatus('error', 'GPS not supported in this browser');
      return;
    }

    this.onStatus('warn', 'Requesting location…');

    navigator.geolocation.getCurrentPosition(
      (pos) => this.handlePosition(pos),
      (err) => this.handleError(err),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
    );

    this.watchId = navigator.geolocation.watchPosition(
      (pos) => this.handlePosition(pos),
      (err) => this.handleError(err),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
    );
  }

  requestOnce() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('GPS not supported'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          this.handlePosition(pos);
          resolve(this.getCoords());
        },
        (err) => reject(err),
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 5000 }
      );
    });
  }

  handlePosition(pos) {
    this.lat = pos.coords.latitude;
    this.lng = pos.coords.longitude;
    this.accuracy = pos.coords.accuracy;
    window._emgLat = this.lat;
    window._emgLng = this.lng;
    this.onStatus('ok', `Location ready (±${Math.round(this.accuracy)}m)`);
    this.onUpdate(this.getCoords());
  }

  handleError(err) {
    const msgs = {
      1: 'Location blocked — allow in browser settings',
      2: 'GPS signal unavailable',
      3: 'Location timed out',
    };
    this.onStatus('error', msgs[err.code] || 'Location unavailable');
  }

  getCoords() {
    if (this.lat === null || this.lng === null) return null;
    return { lat: this.lat, lng: this.lng, accuracy: this.accuracy };
  }

  stop() {
    if (this.watchId !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
  }
}
