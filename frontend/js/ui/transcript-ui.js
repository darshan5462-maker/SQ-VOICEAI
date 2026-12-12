import { $ } from '../ui/dom-helpers.js';
import { escapeHtml } from '../utils/formatters.js';

const ROLE_LABELS = {
  user: '👤 You',
  sys: '🔧 System',
  emergency: '🚨 EMERGENCY',
  agent: '⊕ Aria',
};

export class TranscriptUI {
  constructor() {
    this.containerId = 'transcript';
  }

  get container() {
    return $(this.containerId);
  }

  addMessage(role, text) {
    $('eph')?.remove();
    const tb = this.container;
    if (!tb) return;

    const wrapper = document.createElement('div');
    wrapper.className = `msg ${role}`;

    const label = document.createElement('div');
    label.className = 'msg-label';
    label.textContent = ROLE_LABELS[role] || ROLE_LABELS.agent;

    const bubble = document.createElement('div');
    bubble.className = 'msg-bub';
    bubble.innerHTML = escapeHtml(text);

    wrapper.appendChild(label);
    wrapper.appendChild(bubble);
    tb.appendChild(wrapper);
    tb.scrollTop = tb.scrollHeight;
  }

  showTyping() {
    if ($('typing')) return;
    $('eph')?.remove();
    const tb = this.container;
    if (!tb) return;

    const wrapper = document.createElement('div');
    wrapper.className = 'msg agent';
    wrapper.id = 'typing';

    const label = document.createElement('div');
    label.className = 'msg-label';
    label.textContent = ROLE_LABELS.agent;

    const dots = document.createElement('div');
    dots.className = 'tdots';
    dots.appendChild(document.createElement('span'));
    dots.appendChild(document.createElement('span'));
    dots.appendChild(document.createElement('span'));

    wrapper.appendChild(label);
    wrapper.appendChild(dots);
    tb.appendChild(wrapper);
    tb.scrollTop = tb.scrollHeight;
  }

  hideTyping() {
    $('typing')?.remove();
  }

  clear() {
    const tb = this.container;
    if (!tb) return;
    tb.innerHTML = '';

    const eph = document.createElement('div');
    eph.className = 'eph';
    eph.id = 'eph';

    const icon = document.createElement('span');
    icon.className = 'eph-icon';
    icon.textContent = '⊕';

    const title = document.createElement('div');
    title.className = 'eph-title';
    title.textContent = 'Session cleared';

    const sub = document.createElement('div');
    sub.className = 'eph-sub';
    sub.textContent = 'Ready for next call.';

    eph.appendChild(icon);
    eph.appendChild(title);
    eph.appendChild(sub);
    tb.appendChild(eph);
  }
}
