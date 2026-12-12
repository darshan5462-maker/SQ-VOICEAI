import { apiClient } from '../api/api-client.js';
import { $, setText } from '../ui/dom-helpers.js';
import { showToast } from '../ui/toast.js';
import { cleanPhone10 } from '../utils/formatters.js';

export class EmergencyOverlay {
  constructor({ geoTracker, settingsPanel }) {
    this.geoTracker = geoTracker;
    this.settingsPanel = settingsPanel;
    this.map = null;
    this.marker = null;
    this.accuracyCircle = null;
    this.timer = null;
    this.startTime = null;
  }

  init() {
    $('emgDismissBtn')?.addEventListener('click', () => this.close());
    $('emgShareLocBtn')?.addEventListener('click', () => this.shareLocation());
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && $('emgOverlay')?.classList.contains('active')) {
        this.close();
      }
    });
  }

  showBanner(args = {}) {
    const banner = $('emgBanner');
    if (banner) {
      banner.className = 'emg-banner show';
      setText('emgBody', 'Emergency services alerted. Stay calm — help is coming.');
      const coords = this.geoTracker.getCoords();
      if (coords) {
        setText('emgLoc', `GPS: ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`);
      }
    }
    $('wv')?.classList.add('emergency');
    if (navigator.vibrate) navigator.vibrate([300, 100, 300, 100, 500]);
    this.open(args);
  }

  hideBanner() {
    const banner = $('emgBanner');
    if (banner) banner.className = 'emg-banner';
  }

  isBannerVisible() {
    return Boolean($('emgBanner')?.classList.contains('show'));
  }

  open(args = {}) {
    const overlay = $('emgOverlay');
    if (!overlay) return;
    overlay.classList.add('active');

    setText(
      'emgOverlayId',
      args.emergency_id ? `ID: ${args.emergency_id}` : 'Emergency dispatched'
    );

    this.startTime = Date.now();
    clearInterval(this.timer);
    this.timer = setInterval(() => {
      const sec = Math.floor((Date.now() - this.startTime) / 1000);
      const mins = Math.floor(sec / 60);
      const secs = sec % 60;
      setText('emgElapsed', `${mins}:${secs.toString().padStart(2, '0')}`);
    }, 1000);

    const fa = args.first_aid || args;
    if (fa) this.renderFirstAid(fa);

    this.initMap();

    const s = this.settingsPanel.getSettings();
    if (s.emgPhone) {
      this.notifyEmergencyContact(s.emgPhone, s.emgName, args);
    }
  }

  close() {
    $('emgOverlay')?.classList.remove('active');
    clearInterval(this.timer);
  }

  shareLocation() {
    const coords = this.geoTracker.getCoords();
    if (!coords) {
      showToast('GPS coordinates not available yet — please allow location access.', 'err');
      return;
    }
    window.open(`https://maps.google.com/?q=${coords.lat},${coords.lng}`, '_blank', 'noopener');
  }

  renderFirstAid(fa) {
    if (fa.condition) {
      setText('emgConditionLabel', `⚡ ${fa.condition}`);
    }

    const stepsList = $('emgStepsList');
    if (stepsList && Array.isArray(fa.steps)) {
      stepsList.innerHTML = '';
      fa.steps.forEach((step, idx) => {
        const div = document.createElement('div');
        div.className = 'emg-step';

        const num = document.createElement('div');
        num.className = 'emg-step-num';
        num.textContent = String(idx + 1);

        const txt = document.createElement('div');
        txt.className = 'emg-step-txt';
        txt.textContent = step;

        div.appendChild(num);
        div.appendChild(txt);
        stepsList.appendChild(div);
      });
    }

    const box = $('emgDoNotBox');
    const list = $('emgDoNotList');
    if (box && list && Array.isArray(fa.do_not) && fa.do_not.length > 0) {
      box.style.display = 'block';
      list.innerHTML = '';
      fa.do_not.forEach((item) => {
        const row = document.createElement('div');
        row.className = 'emg-donot-item';

        const icon = document.createElement('span');
        icon.textContent = '⛔';

        const text = document.createElement('span');
        text.textContent = item;

        row.appendChild(icon);
        row.appendChild(text);
        list.appendChild(row);
      });
    }
  }

  initMap() {
    setTimeout(() => {
      const mapEl = $('emg-map');
      if (!mapEl || typeof window.L === 'undefined') return;

      const coords = this.geoTracker.getCoords();
      const defaultLat = coords?.lat || 14.5204;
      const defaultLng = coords?.lng || 75.7224;

      if (!this.map) {
        this.map = window.L.map('emg-map', {
          zoomControl: true,
          attributionControl: false,
        }).setView([defaultLat, defaultLng], coords ? 15 : 7);

        window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '© OpenStreetMap',
        }).addTo(this.map);

        window.L.control.attribution({ prefix: '' }).addTo(this.map);
      } else {
        this.map.invalidateSize();
      }

      if (coords) {
        this.placeMarker(coords.lat, coords.lng, coords.accuracy);
        this.showCoordsBox(coords.lat, coords.lng, coords.accuracy);
      } else {
        this.geoTracker
          .requestOnce()
          .then((fresh) => {
            if (!fresh) return;
            this.placeMarker(fresh.lat, fresh.lng, fresh.accuracy);
            this.showCoordsBox(fresh.lat, fresh.lng, fresh.accuracy);
          })
          .catch(() => {
            const locMsg = $('emgLocatingMsg');
            if (locMsg) {
              locMsg.innerHTML = '<span style="color:#f87171">⚠️ Share your address with 108</span>';
            }
          });
      }
    }, 200);
  }

  showCoordsBox(lat, lng, accuracy) {
    const locMsg = $('emgLocatingMsg');
    const coordsBox = $('emgCoordsBox');
    if (locMsg) locMsg.style.display = 'none';
    if (coordsBox) coordsBox.style.display = 'block';
    setText('emgCoordsText', `${lat.toFixed(5)}, ${lng.toFixed(5)}`);
    if (accuracy) setText('emgAccuracy', `Accuracy: ±${Math.round(accuracy)}m`);
  }

  placeMarker(lat, lng, accuracy) {
    if (!this.map || typeof window.L === 'undefined') return;
    this.map.setView([lat, lng], 16);

    const icon = window.L.divIcon({
      className: '',
      html: '<div class="emg-map-marker"></div>',
      iconSize: [20, 20],
      iconAnchor: [10, 10],
    });

    if (this.marker) this.map.removeLayer(this.marker);
    if (this.accuracyCircle) this.map.removeLayer(this.accuracyCircle);

    this.marker = window.L.marker([lat, lng], { icon }).addTo(this.map);

    const popup = document.createElement('div');
    popup.style.cssText = 'font-family:sans-serif;min-width:180px';
    popup.innerHTML = `
      <div style="font-weight:700;color:#dc2626;margin-bottom:6px">🚨 Emergency Location</div>
      <div style="font-size:12px;color:#374151">${lat.toFixed(5)}, ${lng.toFixed(5)}</div>
      ${
        accuracy
          ? `<div style="font-size:11px;color:#6b7280;margin-top:3px">Accuracy: ±${Math.round(
              accuracy
            )}m</div>`
          : ''
      }
      <a href="https://maps.google.com/?q=${lat},${lng}" target="_blank" rel="noopener"
         style="display:block;margin-top:8px;font-size:12px;color:#2563eb">
        Open in Google Maps →
      </a>
    `;

    this.marker.bindPopup(popup).openPopup();

    if (accuracy) {
      this.accuracyCircle = window.L.circle([lat, lng], {
        radius: accuracy,
        color: '#dc2626',
        fillColor: '#dc2626',
        fillOpacity: 0.08,
        weight: 1,
      }).addTo(this.map);
    }
  }

  notifyEmergencyContact(phone, name, args) {
    const cleanPhone = cleanPhone10(phone);
    if (!cleanPhone || cleanPhone.length !== 10) return;

    const coords = this.geoTracker.getCoords();
    const settings = this.settingsPanel.getSettings();
    const symptoms = args.symptoms || 'Critical medical emergency';
    const location = coords
      ? `GPS: https://maps.google.com/?q=${coords.lat},${coords.lng}`
      : 'Location not available';

    apiClient
      .sendEmergencyContactSms({
        contact_phone: cleanPhone,
        contact_name: name || 'Emergency Contact',
        patient_name: settings.name || 'Patient',
        patient_phone: settings.phone || 'Unknown',
        symptoms,
        location,
        emergency_id: args.emergency_id || 'EMG',
      })
      .catch((err) => {
        console.error('[EmgContact SMS]', err.message);
      });

    showToast(`📞 Calling ${name || 'Emergency Contact'} (${cleanPhone})…`, 'emg');

    setTimeout(() => {
      const callLink = document.createElement('a');
      callLink.href = `tel:${cleanPhone}`;
      callLink.style.display = 'none';
      document.body.appendChild(callLink);
      callLink.click();
      document.body.removeChild(callLink);
    }, 3000);
  }
}
