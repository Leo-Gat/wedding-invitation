// 서버(Apps Script 웹 앱)와 주고받기. apiUrl이 비면 가짜 서버를 쓴다.
import { createFakeApi } from './fake-api.js';

const NETWORK = { ok: false, reason: 'network' };

export function createApi({ apiUrl, fetchImpl = (...a) => fetch(...a), timeoutMs = 15000, fake = {} } = {}) {
  if (!apiUrl) return createFakeApi(fake);

  async function call(url, init = {}) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetchImpl(url, { ...init, signal: ctrl.signal });
      if (!res.ok) return NETWORK;
      return await res.json();
    } catch {
      return NETWORK;
    } finally {
      clearTimeout(timer);
    }
  }

  // text/plain으로 보내야 Apps Script가 사전 요청(CORS preflight) 없이 받는다.
  const post = (body) => call(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
  });

  return {
    status: (key) => call(`${apiUrl}?action=status&k=${encodeURIComponent(key || '')}`),
    submitRsvp: (payload) => post(payload),
    guestbook: () => call(`${apiUrl}?action=guestbook`),
    postGuestbook: ({ name, message }) => post({ action: 'guestbook', name, message }),
  };
}
