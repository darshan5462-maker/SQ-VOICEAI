import { $ } from '../ui/dom-helpers.js';

export class AudioManager {
  constructor() {
    this.localStream = null;
    this.audioEl = null;
    this.audioCtx = null;
    this.analyser = null;
    this.volRaf = null;
    this.muted = false;
  }

  async acquireMicrophone() {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Microphone access requires HTTPS or localhost.');
    }

    try {
      this.localStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.muted = false;
      return this.localStream;
    } catch (err) {
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        throw new Error('Microphone permission denied. Please allow microphone access in your browser.');
      }
      if (err.name === 'NotFoundError') {
        throw new Error('No microphone device found.');
      }
      throw new Error(err.message || 'Failed to access microphone.');
    }
  }

  attachRemoteStream(stream) {
    if (!this.audioEl) {
      this.audioEl = document.createElement('audio');
      this.audioEl.autoplay = true;
    }
    this.audioEl.srcObject = stream;

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    if (!this.audioCtx) {
      this.audioCtx = new AudioContextClass();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }

    const src = this.audioCtx.createMediaStreamSource(stream);
    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = 256;
    src.connect(this.analyser);
    this.startVolumeAnimation();
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach((track) => {
        track.enabled = !this.muted;
      });
    }
    return this.muted;
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  isMuted() {
    return this.muted;
  }

  startVolumeAnimation() {
    if (!this.analyser) return;
    this.stopVolumeAnimation();

    const data = new Uint8Array(this.analyser.frequencyBinCount);
    const loop = () => {
      if (!this.analyser) return;
      this.analyser.getByteFrequencyData(data);
      const avg = data.reduce((a, b) => a + b, 0) / data.length;
      const pct = Math.min(100, Math.round(avg * 2));
      const bar = $('volBar');
      const lbl = $('volLbl');
      if (bar) bar.style.width = `${pct}%`;
      if (lbl) lbl.textContent = `${pct}%`;
      this.volRaf = requestAnimationFrame(loop);
    };
    loop();
  }

  stopVolumeAnimation() {
    if (this.volRaf) {
      cancelAnimationFrame(this.volRaf);
      this.volRaf = null;
    }
    const bar = $('volBar');
    const lbl = $('volLbl');
    if (bar) bar.style.width = '0%';
    if (lbl) lbl.textContent = '0%';
  }

  cleanup() {
    this.stopVolumeAnimation();
    if (this.localStream) {
      this.localStream.getTracks().forEach((track) => track.stop());
      this.localStream = null;
    }
    if (this.audioEl) {
      this.audioEl.srcObject = null;
    }
    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.analyser = null;
    this.muted = false;
  }
}
