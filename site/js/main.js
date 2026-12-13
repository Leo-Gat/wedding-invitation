// 시작점: 차수를 알아 오고, 본문·팝업·방명록을 띄운다.
import { CONFIG } from '../config.js';
import { createApi } from './api.js';
import { fakeOptionsFromSearch } from './fake-api.js';
import { renderPage } from './page.js';

const params = new URLSearchParams(location.search);
const key = params.get('k') || '';
const api = createApi({ apiUrl: CONFIG.apiUrl, fake: { ...fakeOptionsFromSearch(location.search), delayMs: 400 } });

async function start() {
  let status = await api.status(key);
  // 서버에 닿지 못하면 키가 있는 링크는 1차로 보고 연다. 공연 정원은 제출할 때 서버가 다시 지킨다.
  if (!status.ok) status = { ok: true, wave: key ? 1 : 2, performanceOpen: Boolean(key) };
  renderPage(CONFIG, status);
  return status;
}

export const ready = start();
export { api, key };
