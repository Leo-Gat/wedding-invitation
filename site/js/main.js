// 시작점: 차수를 알아 오고, 본문·팝업·방명록을 띄운다.
import { CONFIG } from '../config.js';
import { createApi } from './api.js';
import { fakeOptionsFromSearch } from './fake-api.js';
import { renderPage, applyStatus } from './page.js';
import { initPopup } from './popup.js';
import { initGuestbook } from './guestbook.js';

const params = new URLSearchParams(location.search);
const key = params.get('k') || '';
const api = createApi({ apiUrl: CONFIG.apiUrl, fake: { ...fakeOptionsFromSearch(location.search), delayMs: 400 } });

// 키가 있으면 1차로 보고 먼저 그린 뒤, 서버 답이 오면 고친다. 서버에 닿지 못해도 정원은 제출 때 서버가 다시 지킨다.
const provisional = { ok: true, wave: key ? 1 : 2, performanceOpen: Boolean(key) };
renderPage(CONFIG);
applyStatus(provisional);
const popup = initPopup(api, provisional, key);
initGuestbook(api, document.getElementById('guestbook'));

export const ready = api.status(key).then((status) => {
  if (status.ok) {
    applyStatus(status);
    popup.update(status);
  }
  return status;
});
export { api, key };
