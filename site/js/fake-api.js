// 시트 없이 화면을 볼 때 쓰는 브라우저 안 가짜 서버. 진짜 서버와 같은 응답 모양을 돌려준다.

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function fakeOptionsFromSearch(search) {
  const fake = new URLSearchParams(search).get('fake');
  return { seatsTaken: fake === 'full' ? 120 : 0, failNext: fake === 'fail' };
}

export function createFakeApi({ cap = 120, seatsTaken = 0, failNext = false, testKey = 'test', delayMs = 0 } = {}) {
  const latest = new Map(); // respondentId → 마지막 회신
  const guestbook = [];
  let fail = failNext;
  const waveOf = (key) => (key === testKey ? 1 : 2);
  const taken = (except) => {
    let n = seatsTaken;
    for (const [id, r] of latest) if (id !== except && r.attend === 'performance') n += r.count;
    return n;
  };

  return {
    async status(key) {
      await wait(delayMs);
      const wave = waveOf(key);
      return { ok: true, wave, performanceOpen: wave === 1 && taken() < cap };
    },
    async submitRsvp(p) {
      await wait(delayMs);
      if (fail) { fail = false; return { ok: false, reason: 'network' }; }
      if (p.attend === 'performance') {
        if (waveOf(p.key) !== 1) return { ok: false, reason: 'invalid', field: 'attend' };
        if (taken(p.respondentId) + p.count > cap) return { ok: false, reason: 'full' };
      }
      latest.set(p.respondentId, { ...p });
      return { ok: true };
    },
    async guestbook() {
      await wait(delayMs);
      return { ok: true, entries: guestbook.slice().reverse() };
    },
    async postGuestbook({ name, message }) {
      await wait(delayMs);
      if (!name?.trim()) return { ok: false, reason: 'invalid', field: 'name' };
      if (!message?.trim()) return { ok: false, reason: 'invalid', field: 'message' };
      const d = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10).replace(/-/g, '.');
      guestbook.push({ name: name.trim(), message: message.trim(), date: d });
      return { ok: true };
    },
  };
}
