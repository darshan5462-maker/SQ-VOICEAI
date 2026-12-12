import { $, setText, setClass } from '../ui/dom-helpers.js';
import { capitalizeFirst, formatClockTime } from '../utils/formatters.js';

const URGENCY_CLASS = {
  critical: 'urg-c',
  high: 'urg-h',
  medium: 'urg-m',
  low: 'urg-l',
};

export class StatusPanel {
  constructor() {
    this.flashTimer = null;
  }

  setServerOnline(health) {
    setClass('dot-srv', 'sbar-dot ok');
    setClass('connRow', 'status-row ok');
    setText('connTxt', 'Server online · Voice AI active');
    setClass('dot-rt', health?.openai_configured === false ? 'sbar-dot warn' : 'sbar-dot ok');
    if (health?.openai_configured === false) {
      setText('rtBadge', 'API key missing');
      setClass('rtBadge', 'card-badge badge-orange');
    } else {
      setText('rtBadge', 'Realtime ready');
      setClass('rtBadge', 'card-badge badge-green');
    }

    const smsOn = Boolean(
      health?.notifications?.sms ||
        health?.notifications?.twilio ||
        health?.notifications?.fast2sms
    );
    setClass('nc-sms', 'nchan ' + (smsOn ? 'nc-green' : 'nc-gray'));
    setText('notifBadge', smsOn ? 'Active' : 'Not configured');
    setClass('notifBadge', 'card-badge ' + (smsOn ? 'badge-green' : 'badge-orange'));
  }

  setServerOffline(message = 'Server offline — verify backend connection') {
    setClass('dot-srv', 'sbar-dot err');
    setClass('dot-rt', 'sbar-dot err');
    setClass('connRow', 'status-row err');
    setText('connTxt', message);
    setText('rtBadge', 'Offline');
    setClass('rtBadge', 'card-badge badge-red');
  }

  setRealtimeConnected() {
    setClass('dot-rt', 'sbar-dot ok');
    setClass('rtBadge', 'card-badge badge-green');
    setText('rtBadge', 'Connected');
    setClass('connRow', 'status-row ok');
    setText('connTxt', 'OpenAI Realtime WebRTC · Active');
  }

  setRealtimeDisconnected() {
    setText('rtBadge', 'Realtime ready');
    setClass('rtBadge', 'card-badge badge-green');
    setClass('connRow', 'status-row warn');
    setText('connTxt', 'Click call button to reconnect');
    setClass('dot-rt', 'sbar-dot');
  }

  setRealtimeFailed(message) {
    setClass('connRow', 'status-row err');
    setText('connTxt', `Connection failed: ${message}`);
    setClass('dot-rt', 'sbar-dot err');
  }

  updateStats({ turns, books, tools, escs }) {
    if (turns !== undefined) {
      setText('s-turns', String(turns));
      setText('sb-turns', String(turns));
    }
    if (books !== undefined) {
      setText('s-books', String(books));
      setText('feedBadge', `${books} confirmed`);
    }
    if (tools !== undefined) {
      setText('s-tools', String(tools));
    }
    if (escs !== undefined) {
      setText('s-esc', String(escs));
    }
  }

  setLanguage({ lang, flag }) {
    const chip = $('langChip');
    if (chip) {
      chip.textContent = `${flag} ${lang}`;
      chip.style.background = '#f5f3ff';
      chip.style.borderColor = 'rgba(124,58,237,0.3)';
    }
    setText('langBadge', `${flag} ${lang}`);
    const display = $('langDisplay');
    if (display) {
      display.textContent = `${flag} ${lang}`;
      display.style.display = 'inline';
    }
    setText('sb-lang', lang);
  }

  resetLanguage() {
    const chip = $('langChip');
    if (chip) {
      chip.textContent = '🌐 Language auto-detect';
      chip.style.background = '';
      chip.style.borderColor = '';
    }
    setText('langBadge', 'Auto-detect');
    const display = $('langDisplay');
    if (display) display.style.display = 'none';
    setText('sb-lang', 'detecting…');
  }

  logTool(icon, name, status) {
    const log = $('toolLog');
    if (!log) return;

    log.querySelector('.tool-log-empty')?.remove();

    const cls = status === 'ok' ? 'tl-ok' : status === 'err' ? 'tl-err' : 'tl-pend';
    const row = document.createElement('div');
    row.className = 'tlog-row';

    const nameSpan = document.createElement('span');
    nameSpan.className = 'tl-name';
    nameSpan.textContent = `${icon} ${name}`;

    const statusSpan = document.createElement('span');
    statusSpan.className = cls;
    statusSpan.textContent = status.toUpperCase();

    const tsSpan = document.createElement('span');
    tsSpan.className = 'tl-ts';
    tsSpan.textContent = formatClockTime();

    row.appendChild(nameSpan);
    row.appendChild(statusSpan);
    row.appendChild(tsSpan);
    log.insertBefore(row, log.firstChild);
  }

  flashTool(text) {
    const el = $('toolFlash');
    if (!el) return;
    setText('toolFlashTxt', text);
    el.classList.add('on');
    clearTimeout(this.flashTimer);
    this.flashTimer = setTimeout(() => el.classList.remove('on'), 3000);
  }

  renderBookings(bookings) {
    const feed = $('bookFeed');
    if (!feed) return;

    setText('s-books', String(bookings.length));
    setText('feedBadge', `${bookings.length} confirmed`);

    if (!bookings.length) {
      feed.innerHTML =
        '<div class="feed-empty">No bookings yet.<br/>Book appointments at any hospital<br/>across Karnataka districts.</div>';
      return;
    }

    feed.innerHTML = '';
    [...bookings].reverse().forEach((b) => {
      const urg = (b.urgency || 'low').toLowerCase();
      const uc = URGENCY_CLASS[urg] || 'urg-l';

      const row = document.createElement('div');
      row.className = 'booking-row';

      const top = document.createElement('div');
      top.className = 'br-top';

      const refSpan = document.createElement('span');
      refSpan.className = 'br-ref';
      refSpan.textContent = b.ref || 'SQ-BOOKING';

      const urgSpan = document.createElement('span');
      urgSpan.className = `urg-badge ${uc}`;
      urgSpan.textContent = urg.toUpperCase();

      top.appendChild(refSpan);
      top.appendChild(urgSpan);

      const nameEl = document.createElement('div');
      nameEl.className = 'br-name';
      nameEl.textContent = b.patient || 'Patient';

      const detailEl = document.createElement('div');
      detailEl.className = 'br-detail';
      detailEl.textContent = `${capitalizeFirst(b.day)} at ${b.time || '09:00'}${
        b.hospital ? ` · ${b.hospital}` : ''
      }`;

      const docEl = document.createElement('div');
      docEl.className = 'br-doctor';
      docEl.textContent = `${b.doctor || 'Available Doctor'} · ${
        b.specialty || b.service || 'General'
      }`;

      row.appendChild(top);
      row.appendChild(nameEl);
      row.appendChild(detailEl);
      row.appendChild(docEl);
      feed.appendChild(row);
    });
  }
}
