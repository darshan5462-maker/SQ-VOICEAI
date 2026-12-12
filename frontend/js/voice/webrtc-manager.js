import { CONFIG } from '../config.js';

export class WebRTCManager {
  constructor() {
    this.pc = null;
    this.dc = null;
    this.active = false;
  }

  isActive() {
    return this.active;
  }

  isChannelOpen() {
    return Boolean(this.dc && this.dc.readyState === 'open');
  }

  sendEvent(payload) {
    if (!this.isChannelOpen()) return false;
    this.dc.send(JSON.stringify(payload));
    return true;
  }

  async connect({
    ephemeralKey,
    model = CONFIG.DEFAULT_REALTIME_MODEL,
    localStream,
    onRemoteTrack,
    onOpen,
    onMessage,
    onClose,
    onError,
  }) {
    this.disconnect();

    const pc = new RTCPeerConnection();
    this.pc = pc;

    pc.ontrack = (event) => {
      if (event.streams?.[0] && onRemoteTrack) {
        onRemoteTrack(event.streams[0]);
      }
    };

    pc.onconnectionstatechange = () => {
      if (['failed', 'disconnected', 'closed'].includes(pc.connectionState) && this.active) {
        this.active = false;
        if (pc.connectionState === 'failed' && onError) {
          onError(new Error('WebRTC peer connection lost.'));
        }
        if (onClose) onClose();
      }
    };

    localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));

    const dc = pc.createDataChannel('oai-events');
    this.dc = dc;

    dc.onopen = () => {
      this.active = true;
      if (onOpen) onOpen();
    };

    dc.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data);
        if (onMessage) onMessage(parsed);
      } catch (err) {
        console.error('[WebRTC] Failed to parse event:', err);
      }
    };

    dc.onclose = () => {
      const wasActive = this.active;
      this.active = false;
      if (wasActive && onClose) onClose();
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    const sdpResp = await fetch(CONFIG.OPENAI_REALTIME_CALLS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ephemeralKey}`,
        'Content-Type': 'application/sdp',
      },
      body: offer.sdp,
    });

    if (!sdpResp.ok) {
      throw new Error(`OpenAI SDP negotiation failed (${sdpResp.status})`);
    }

    const answerSdp = await sdpResp.text();
    await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });
  }

  disconnect() {
    this.active = false;
    if (this.dc) {
      try {
        this.dc.close();
      } catch {
        // Ignore close errors
      }
      this.dc = null;
    }
    if (this.pc) {
      try {
        this.pc.close();
      } catch {
        // Ignore close errors
      }
      this.pc = null;
    }
  }
}
