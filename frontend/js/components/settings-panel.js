import { $, setText } from '../ui/dom-helpers.js';

const STORAGE_KEY = 'sq_settings';

export class SettingsPanel {
  constructor() {
    this.saveBadgeTimer = null;
    this.saveMsgTimer = null;
  }

  init() {
    this.load();
    ['settingName', 'settingPhone', 'settingEmgName', 'settingEmgPhone'].forEach((id) => {
      $(id)?.addEventListener('input', () => this.save());
    });
  }

  getSettings() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    } catch {
      return {};
    }
  }

  load() {
    const s = this.getSettings();
    if (s.name && $('settingName')) $('settingName').value = s.name;
    if (s.phone && $('settingPhone')) $('settingPhone').value = s.phone;
    if (s.emgName && $('settingEmgName')) $('settingEmgName').value = s.emgName;
    if (s.emgPhone && $('settingEmgPhone')) $('settingEmgPhone').value = s.emgPhone;
  }

  save() {
    const settings = {
      name: $('settingName')?.value.trim() || '',
      phone: $('settingPhone')?.value.trim() || '',
      emgName: $('settingEmgName')?.value.trim() || '',
      emgPhone: $('settingEmgPhone')?.value.trim() || '',
    };

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }

    setText('settingsSavedMsg', '✓ Settings saved');
    clearTimeout(this.saveMsgTimer);
    this.saveMsgTimer = setTimeout(() => setText('settingsSavedMsg', ''), 2000);

    const badge = $('settingsSavedBadge');
    if (badge) {
      badge.style.display = 'inline-block';
      clearTimeout(this.saveBadgeTimer);
      this.saveBadgeTimer = setTimeout(() => {
        badge.style.display = 'none';
      }, 2000);
    }
  }

  updateGpsStatus(state, text) {
    const row = $('gpsStatusRow');
    const txt = $('gpsStatusTxt');
    const dot = $('gpsDot');
    if (!row || !txt) return;

    row.className =
      'gps-status ' + (state === 'ok' ? 'gps-ok' : state === 'error' ? 'gps-err' : 'gps-warn');
    const icons = { ok: '✅', warn: '📍', error: '❌' };
    if (dot) dot.textContent = icons[state] || '📍';
    txt.textContent = text;
  }
}
