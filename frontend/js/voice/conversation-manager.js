import { $, setClass, setText } from '../ui/dom-helpers.js';
import { detectLanguageFromText } from '../utils/language.js';

const CALL_BTN_ICONS = {
  IDLE: '📞',
  CONNECTING: '⏳',
  LISTENING: '🔴',
  SPEAKING: '🔊',
  ACTIVE: '🎙️',
  EMERGENCY: '🚨',
};

const CALL_LABELS = {
  IDLE: 'Click to start WebRTC call',
  CONNECTING: 'Connecting…',
  LISTENING: 'Listening — speak now',
  SPEAKING: 'Speaking — interrupt anytime',
  ACTIVE: 'Call active — always listening',
  EMERGENCY: '🚨 EMERGENCY — Help dispatched',
};

export const TOOL_META = {
  search_hospitals: { icon: '🏥', label: 'Searching Karnataka hospitals…' },
  get_hospital_details: { icon: 'ℹ️', label: 'Fetching hospital details…' },
  list_districts: { icon: '🗺️', label: 'Listing Karnataka districts…' },
  assess_urgency: { icon: '🩺', label: 'Assessing urgency…' },
  trigger_emergency: { icon: '🚨', label: 'DISPATCHING EMERGENCY…' },
  send_booking_notification: { icon: '📱', label: 'Sending notification…' },
  check_availability: { icon: '📅', label: 'Checking slots…' },
  book_appointment: { icon: '✅', label: 'Confirming booking…' },
  reschedule_appointment: { icon: '🔄', label: 'Rescheduling…' },
  cancel_appointment: { icon: '❌', label: 'Cancelling…' },
  get_clinic_info: { icon: 'ℹ️', label: 'Fetching info…' },
};

export class ConversationManager {
  constructor({ statusPanel, transcriptUI }) {
    this.statusPanel = statusPanel;
    this.transcriptUI = transcriptUI;
    this.state = 'IDLE';
    this.chatHistory = [];
    this.turns = 0;
    this.tools = 0;
    this.books = 0;
    this.escs = 0;
    this.detectedLang = null;
  }

  getState() {
    return this.state;
  }

  setState(nextState) {
    this.state = nextState;
    setClass('ringS', `ring-sys ${nextState}`);
    setClass('stateLbl', `state-lbl ${nextState}`);
    setText('stateLbl', CALL_LABELS[nextState] || CALL_LABELS.IDLE);
    setText('callBtn', CALL_BTN_ICONS[nextState] || CALL_BTN_ICONS.IDLE);
    setText('sb-state', nextState.toLowerCase());

    const wvOn = ['LISTENING', 'SPEAKING', 'ACTIVE', 'EMERGENCY'].includes(nextState);
    setClass('wv', 'wv' + (wvOn ? ' on' : '') + (nextState === 'EMERGENCY' ? ' emergency' : ''));
    setClass('barge', 'barge-pill' + (nextState === 'SPEAKING' ? ' on' : ''));
  }

  setCallControlsVisible(visible) {
    const controls = $('voiceControls');
    if (controls) {
      controls.classList.toggle('show', Boolean(visible));
    }
  }

  updateMuteButton(muted) {
    const btn = $('muteBtn');
    if (!btn) return;
    btn.classList.toggle('muted', muted);
    btn.textContent = muted ? '🔇 Unmute Mic' : '🎙️ Mute Mic';
    btn.setAttribute('aria-pressed', String(muted));
  }

  detectAndSetLanguage(text) {
    if (this.detectedLang || !text) return;
    const detected = detectLanguageFromText(text);
    this.detectedLang = detected.lang;
    this.statusPanel.setLanguage(detected);
    this.transcriptUI.addMessage(
      'sys',
      `${detected.flag} Language detected: ${detected.lang} — Aria will continue in ${detected.lang}`
    );
  }

  incrementTurns() {
    this.turns += 1;
    this.statusPanel.updateStats({ turns: this.turns });
  }

  incrementTools() {
    this.tools += 1;
    this.statusPanel.updateStats({ tools: this.tools });
  }

  incrementBookings() {
    this.books += 1;
    this.statusPanel.updateStats({ books: this.books });
  }

  decrementBookings() {
    this.books = Math.max(0, this.books - 1);
    this.statusPanel.updateStats({ books: this.books });
  }

  incrementEscalations() {
    this.escs += 1;
    this.statusPanel.updateStats({ escs: this.escs });
  }

  resetStats(keepCallActive) {
    this.chatHistory = [];
    this.turns = 0;
    this.tools = 0;
    this.books = 0;
    this.escs = 0;
    this.detectedLang = null;

    if (!keepCallActive) {
      this.setState('IDLE');
    }

    setClass('wv', 'wv');
    this.statusPanel.resetLanguage();
    this.statusPanel.updateStats({ turns: 0, books: 0, tools: 0, escs: 0 });
  }
}
