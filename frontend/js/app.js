import { apiClient } from './api/api-client.js';
import { $ } from './ui/dom-helpers.js';
import { TranscriptUI } from './ui/transcript-ui.js';
import { SettingsPanel } from './components/settings-panel.js';
import { StatusPanel } from './components/status-panel.js';
import { EmergencyOverlay } from './components/emergency-overlay.js';
import { GeolocationTracker } from './utils/geolocation.js';
import { AudioManager } from './voice/audio-manager.js';
import { WebRTCManager } from './voice/webrtc-manager.js';
import { ConversationManager } from './voice/conversation-manager.js';
import { VoiceAgent } from './voice/voice-agent.js';

async function bootstrap() {
  const transcriptUI = new TranscriptUI();
  const settingsPanel = new SettingsPanel();
  const statusPanel = new StatusPanel();

  const geoTracker = new GeolocationTracker({
    onStatus: (state, msg) => settingsPanel.updateGpsStatus(state, msg),
  });

  const emergencyOverlay = new EmergencyOverlay({
    geoTracker,
    settingsPanel,
  });

  const audioManager = new AudioManager();
  const webrtcManager = new WebRTCManager();
  const conversationManager = new ConversationManager({
    statusPanel,
    transcriptUI,
  });

  const voiceAgent = new VoiceAgent({
    audioManager,
    webrtcManager,
    conversationManager,
    statusPanel,
    transcriptUI,
    emergencyOverlay,
    geoTracker,
  });

  // Initialize UI components
  settingsPanel.init();
  emergencyOverlay.init();
  geoTracker.start();

  // Wire controls
  $('callBtn')?.addEventListener('click', () => voiceAgent.toggleCall());
  $('muteBtn')?.addEventListener('click', () => voiceAgent.toggleMute());
  $('hangupBtn')?.addEventListener('click', () => voiceAgent.stopCall());
  $('clearChatBtn')?.addEventListener('click', () => voiceAgent.clearSession());
  $('sendBtn')?.addEventListener('click', () => voiceAgent.sendTextMessage());
  $('textInp')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      voiceAgent.sendTextMessage();
    }
  });

  document.querySelectorAll('.sc-row[data-query]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const q = btn.getAttribute('data-query');
      if (q) voiceAgent.sendTextMessage(q);
    });
  });

  // Check backend health & load existing bookings
  try {
    const health = await apiClient.getHealth();
    statusPanel.setServerOnline(health);
    transcriptUI.addMessage(
      'sys',
      '✅ ShadowQuant Smart Clinic — Aria ready · Covers all Karnataka districts · Ask about hospitals, doctors, or book appointments'
    );
    await voiceAgent.refreshBookings();
  } catch (err) {
    statusPanel.setServerOffline('Server offline — check backend connection');
    transcriptUI.addMessage('sys', `⚠️ ${err.message || 'Server offline.'}`);
  }
}

document.addEventListener('DOMContentLoaded', bootstrap);
