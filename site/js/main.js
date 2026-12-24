// 시작점: 차수를 알아 오고, 본문·팝업을 띄운다.
import { CONFIG } from '../config.js';
import { createApi } from './api.js';
import { fakeOptionsFromSearch } from './fake-api.js';
import { renderPage, renderText, applyStatus } from './page.js';
import { initPopup } from './popup.js';
import { initMusic } from './music.js';
import { initNames } from './names.js';
import { initLang, onLangChange, localConfig } from './i18n.js';

const params = new URLSearchParams(location.search);
const key = params.get('k') || '';
const api = createApi({ apiUrl: CONFIG.apiUrl, fake: { ...fakeOptionsFromSearch(location.search), delayMs: 400 } });

// 키가 있으면 1차로 보고 먼저 그린 뒤, 서버 답이 오면 고친다. 서버에 닿지 못해도 정원은 제출 때 서버가 다시 지킨다.
const provisional = { ok: true, wave: key ? 1 : 2, performanceOpen: Boolean(key) };
initLang();
renderPage(localConfig(CONFIG));
onLangChange(() => renderText(localConfig(CONFIG)));
const writeNames = initNames();
applyStatus(provisional);
const popup = initPopup(api, provisional, key);
initMusic();
// 팝업에 가려 지나가 버리지 않게, 팝업을 닫은 뒤에 이름을 쓴다(이미 회신한 분은 팝업이 없으니 바로).
popup.closed.then(writeNames);

// 표지가 화면 밖에 있는 동안은 별 반짝임을 멈춘다. 안 보이는 별이 스크롤을 무겁게 하지 않게.
if ('IntersectionObserver' in window) {
  const cover = document.querySelector('.cover');
  new IntersectionObserver(([e]) => cover.classList.toggle('away', !e.isIntersecting)).observe(cover);
}

export const ready = api.status(key).then((status) => {
  if (status.ok) {
    applyStatus(status);
    popup.update(status);
  }
  return status;
});
export { api, key };
