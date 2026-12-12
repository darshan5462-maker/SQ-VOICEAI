import { CONFIG } from '../config.js';

class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

async function request(path, options = {}) {
  const { timeoutMs = CONFIG.REQUEST_TIMEOUT_MS, headers = {}, ...rest } = options;
  const baseUrl = CONFIG.API_BASE_URL;
  const url = `${baseUrl}${path}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...rest,
      headers: {
        ...(rest.body ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      signal: controller.signal,
    });

    const contentType = response.headers.get('content-type') || '';
    const payload = contentType.includes('application/json')
      ? await response.json().catch(() => ({}))
      : await response.text().catch(() => '');

    if (!response.ok) {
      const msg =
        (typeof payload === 'object' && payload?.error) ||
        `Request failed with status ${response.status}`;
      throw new ApiError(msg, response.status, payload);
    }

    return payload;
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new ApiError('Request timed out. Please check your connection and try again.', 408);
    }
    if (err instanceof ApiError) {
      throw err;
    }
    throw new ApiError(
      'Unable to reach the backend server. Please verify the API service is online.',
      0
    );
  } finally {
    clearTimeout(timer);
  }
}

export const apiClient = {
  getHealth() {
    return request('/api/health', { method: 'GET', timeoutMs: 10000 });
  },

  createRealtimeToken() {
    return request('/api/realtime-token', { method: 'POST' });
  },

  sendChat(messages) {
    return request('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ messages }),
    });
  },

  executeToolCall(name, args) {
    return request('/api/tool-call', {
      method: 'POST',
      body: JSON.stringify({ name, arguments: args }),
    });
  },

  getBookings() {
    return request('/api/bookings', { method: 'GET' });
  },

  sendEmergencyContactSms(payload) {
    return request('/api/emergency-contact-sms', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

export { ApiError };
