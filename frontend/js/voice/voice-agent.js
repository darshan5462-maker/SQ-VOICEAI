import { apiClient } from '../api/api-client.js';
import { $ } from '../ui/dom-helpers.js';
import { showToast } from '../ui/toast.js';
import { TOOL_META } from './conversation-manager.js';

const CRITICAL_SYMPTOM_HINTS = [
  'severe pain',
  'unbearable',
  'jaw broken',
  'swelling face',
  'bleeding',
  'knocked out',
  'abscess',
  'cannot breathe',
  'can not breathe',
  'chest pain',
  'unconscious',
  'stroke',
  'heart attack',
];

export class VoiceAgent {
  constructor({
    audioManager,
    webrtcManager,
    conversationManager,
    statusPanel,
    transcriptUI,
    emergencyOverlay,
    geoTracker,
  }) {
    this.audio = audioManager;
    this.rtc = webrtcManager;
    this.conv = conversationManager;
    this.statusPanel = statusPanel;
    this.transcript = transcriptUI;
    this.emergencyOverlay = emergencyOverlay;
    this.geo = geoTracker;
    this.isSendingText = false;
  }

  async toggleCall() {
    if (this.conv.getState() === 'CONNECTING') return;
    if (this.rtc.isActive()) {
      this.stopCall();
      return;
    }
    await this.startCall();
  }

  async startCall() {
    this.conv.setState('CONNECTING');
    showToast('🔗 Connecting to OpenAI Realtime…');

    try {
      const { client_secret, model } = await apiClient.createRealtimeToken();
      if (!client_secret?.value) {
        throw new Error('Backend did not return a valid Realtime session token.');
      }

      const micStream = await this.audio.acquireMicrophone();

      await this.rtc.connect({
        ephemeralKey: client_secret.value,
        model,
        localStream: micStream,
        onRemoteTrack: (remoteStream) => this.audio.attachRemoteStream(remoteStream),
        onOpen: () => {
          this.conv.setState('ACTIVE');
          this.conv.setCallControlsVisible(true);
          this.conv.updateMuteButton(false);
          this.transcript.addMessage(
            'sys',
            '✅ OpenAI Realtime WebRTC connected — Aria is listening'
          );
          showToast('📞 Call connected — speak in any language');
          this.statusPanel.setRealtimeConnected();
        },
        onMessage: (event) => this.handleRealtimeEvent(event),
        onClose: () => {
          this.audio.cleanup();
          this.conv.setCallControlsVisible(false);
          this.conv.setState('IDLE');
          this.statusPanel.setRealtimeDisconnected();
        },
        onError: (err) => {
          showToast(`❌ ${err.message}`, 'err');
        },
      });

      this.transcript.addMessage(
        'sys',
        '🎙️ Aria listening — speak in English, हिंदी, or ಕನ್ನಡ. Ask about any hospital or clinic across Karnataka.'
      );
    } catch (err) {
      console.error('Realtime error:', err);
      this.rtc.disconnect();
      this.audio.cleanup();
      this.conv.setCallControlsVisible(false);
      this.conv.setState('IDLE');
      this.transcript.addMessage('agent', `⚠️ Could not start call: ${err.message}`);
      showToast('❌ Call failed — check configuration', 'err');
      this.statusPanel.setRealtimeFailed(err.message);
    }
  }

  stopCall() {
    this.rtc.disconnect();
    this.audio.cleanup();
    this.conv.setCallControlsVisible(false);
    this.conv.updateMuteButton(false);
    this.conv.setState('IDLE');
    this.transcript.addMessage('sys', '📵 Call ended');
    showToast('📵 Call ended');
    this.statusPanel.setRealtimeDisconnected();
  }

  toggleMute() {
    if (!this.rtc.isActive()) return;
    const muted = this.audio.toggleMute();
    this.conv.updateMuteButton(muted);
    showToast(muted ? '🔇 Microphone muted' : '🎙️ Microphone unmuted');
  }

  async handleRealtimeEvent(ev) {
    const t = ev.type;

    if (t === 'conversation.item.input_audio_transcription.completed') {
      const txt = ev.transcript?.trim();
      if (txt) {
        this.transcript.addMessage('user', txt);
        this.conv.incrementTurns();
        this.conv.detectAndSetLanguage(txt);
      }
    }

    if (t === 'response.output_audio_transcript.done' || t === 'response.audio_transcript.done') {
      const txt = ev.transcript?.trim();
      if (txt) {
        this.transcript.addMessage('agent', txt);
      }
    }

    if (
      t === 'response.output_audio.started' ||
      t === 'response.audio.started' ||
      t === 'response.created'
    ) {
      this.conv.setState('SPEAKING');
    }

    if (
      t === 'response.output_audio.done' ||
      t === 'response.audio.done' ||
      t === 'response.done'
    ) {
      if (this.rtc.isActive()) {
        this.conv.setState('ACTIVE');
      }
    }

    // True barge-in: cancel generation & clear output playback buffer immediately
    if (t === 'input_audio_buffer.speech_started') {
      if (this.conv.getState() === 'SPEAKING' && this.rtc.isChannelOpen()) {
        this.rtc.sendEvent({ type: 'response.cancel' });
        this.rtc.sendEvent({ type: 'output_audio_buffer.clear' });
        this.transcript.addMessage('sys', '🎤 Interrupted — listening…');
      }
      this.conv.setState('LISTENING');
    }

    if (t === 'input_audio_buffer.speech_stopped') {
      if (this.rtc.isActive()) {
        this.conv.setState('ACTIVE');
      }
    }

    if (t === 'response.cancelled') {
      if (this.rtc.isActive()) {
        this.conv.setState('ACTIVE');
      }
    }

    if (t === 'response.function_call_arguments.done') {
      await this.handleRealtimeToolCall(ev.call_id, ev.name, ev.arguments);
    }

    if (t === 'error' && ev.error?.message) {
      this.transcript.addMessage('sys', `⚠️ Realtime notice: ${ev.error.message}`);
    }
  }

  async handleRealtimeToolCall(callId, name, argsStr) {
    this.conv.incrementTools();
    const meta = TOOL_META[name] || { icon: '⚙️', label: 'Processing…' };

    this.statusPanel.flashTool(`${meta.icon} ${meta.label}`);
    this.statusPanel.logTool(meta.icon, name, 'pend');

    let args = {};
    try {
      args = typeof argsStr === 'string' ? JSON.parse(argsStr) : argsStr || {};
    } catch {
      args = {};
    }

    const coords = this.geo.getCoords();
    if (name === 'trigger_emergency') {
      if (coords) {
        args.lat = coords.lat;
        args.lng = coords.lng;
      }
      this.conv.setState('EMERGENCY');
      this.transcript.addMessage(
        'emergency',
        '🚨 CRITICAL EMERGENCY DETECTED — Dispatching emergency services to your location RIGHT NOW. Stay calm.'
      );
      this.emergencyOverlay.showBanner(args);
      this.conv.incrementEscalations();
      showToast('🚨 EMERGENCY: Services dispatched!', 'emg');
    }

    if (name === 'assess_urgency') {
      const s = (args.symptoms || '').toLowerCase();
      if (CRITICAL_SYMPTOM_HINTS.some((k) => s.includes(k))) {
        this.conv.incrementEscalations();
      }
    }

    try {
      const payloadArgs =
        name === 'trigger_emergency' && coords ? JSON.stringify(args) : argsStr || JSON.stringify(args);
      const result = await apiClient.executeToolCall(name, payloadArgs);

      if (name === 'book_appointment' && result.status === 'confirmed') {
        this.conv.incrementBookings();
        setTimeout(() => this.refreshBookings(), 800);
        this.transcript.addMessage(
          'sys',
          `✅ Booking confirmed — Ref: ${result.ref} | Notification: ${
            result.notification_sent || 'pending'
          }`
        );
      }

      if (name === 'send_booking_notification') {
        this.transcript.addMessage(
          'sys',
          `📱 Notification ${result.status} via ${result.channel_used || 'system'}`
        );
      }

      if (name === 'trigger_emergency') {
        this.emergencyOverlay.showBanner({ ...args, ...result });
      }

      if (name === 'cancel_appointment') {
        this.conv.decrementBookings();
        setTimeout(() => this.refreshBookings(), 800);
      }

      this.statusPanel.logTool(meta.icon, name, 'ok');

      if (this.rtc.isChannelOpen()) {
        this.rtc.sendEvent({
          type: 'conversation.item.create',
          item: {
            type: 'function_call_output',
            call_id: callId,
            output: JSON.stringify(result),
          },
        });
        this.rtc.sendEvent({ type: 'response.create' });
      }
    } catch (err) {
      this.statusPanel.logTool(meta.icon, name, 'err');
      console.error('Tool error:', err);
    }
  }

  async sendTextMessage(explicitText) {
    if (this.isSendingText) return;
    const input = $('textInp');
    const sendBtn = $('sendBtn');
    const text = (explicitText !== undefined ? explicitText : input?.value || '').trim();
    if (!text) return;

    if (input) input.value = '';
    this.isSendingText = true;
    if (sendBtn) sendBtn.disabled = true;

    this.transcript.addMessage('user', text);
    this.conv.detectAndSetLanguage(text);

    if (!this.rtc.isActive()) {
      this.conv.setState('CONNECTING');
    }
    this.transcript.showTyping();

    let triggeredEmergency = false;

    try {
      this.conv.chatHistory.push({ role: 'user', content: text });
      const data = await apiClient.sendChat(this.conv.chatHistory);

      this.conv.chatHistory = Array.isArray(data.messages) ? data.messages : this.conv.chatHistory;
      this.transcript.hideTyping();
      this.conv.incrementTurns();

      if (Array.isArray(data.tool_calls) && data.tool_calls.length > 0) {
        data.tool_calls.forEach((tc) => {
          this.conv.incrementTools();
          const meta = TOOL_META[tc.tool] || { icon: '⚙️', label: tc.tool };
          this.statusPanel.logTool(meta.icon, tc.tool, 'ok');
          this.statusPanel.flashTool(`${meta.icon} ${tc.tool}`);

          if (tc.tool === 'trigger_emergency') {
            triggeredEmergency = true;
            this.emergencyOverlay.showBanner({ ...tc.args, ...tc.result });
            this.conv.incrementEscalations();
            this.transcript.addMessage(
              'emergency',
              `🚨 EMERGENCY DISPATCHED — ${tc.result?.message || ''}`
            );
            this.conv.setState('EMERGENCY');
          }

          if (tc.tool === 'assess_urgency' && tc.result?.urgency === 'critical') {
            this.conv.incrementEscalations();
          }

          if (tc.tool === 'book_appointment' && tc.result?.status === 'confirmed') {
            this.conv.incrementBookings();
            setTimeout(() => this.refreshBookings(), 800);
            this.transcript.addMessage(
              'sys',
              `✅ Ref: ${tc.result.ref} | Notif: ${tc.result.notification_sent || 'pending'}`
            );
          }

          if (tc.tool === 'cancel_appointment') {
            this.conv.decrementBookings();
            setTimeout(() => this.refreshBookings(), 800);
          }
        });
      }

      if (data.reply) {
        this.transcript.addMessage('agent', data.reply);
      }
    } catch (err) {
      this.transcript.hideTyping();
      this.transcript.addMessage('agent', `⚠️ ${err.message || 'Connection error'}`);
    } finally {
      this.isSendingText = false;
      if (sendBtn) sendBtn.disabled = false;
      if (!triggeredEmergency) {
        this.conv.setState(this.rtc.isActive() ? 'ACTIVE' : 'IDLE');
      }
    }
  }

  async refreshBookings() {
    try {
      const bookings = await apiClient.getBookings();
      if (Array.isArray(bookings)) {
        this.statusPanel.renderBookings(bookings);
      }
    } catch (err) {
      console.warn('[Bookings] Refresh failed:', err.message);
    }
  }

  clearSession() {
    if (this.emergencyOverlay.isBannerVisible()) {
      if (!window.confirm('Clear will dismiss the emergency banner too. Continue?')) {
        return;
      }
    }
    this.transcript.clear();
    this.emergencyOverlay.hideBanner();
    this.conv.resetStats(this.rtc.isActive());
  }
}
