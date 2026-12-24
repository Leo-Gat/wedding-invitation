// 오시는 길의 움직이는 지도(카카오맵). 키가 없거나 지도를 못 불러오면 칸을 숨기고 길찾기 버튼만 남긴다.
// 키는 카카오 개발자 사이트의 "JavaScript 키". 등록한 사이트 주소에서만 작동해 공개돼도 괜찮다.

function loadSdk(key) {
  return new Promise((resolve, reject) => {
    if (window.kakao?.maps) return resolve(window.kakao);
    const s = document.createElement('script');
    s.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(key)}&autoload=false&libraries=services`;
    s.onload = () => (window.kakao?.maps ? resolve(window.kakao) : reject(new Error('kakao sdk')));
    s.onerror = reject;
    document.head.append(s);
  });
}

// 좌표를 config에 적어 두면 그대로 쓰고, 없으면 주소로 찾는다.
function findPlace(kakao, venue) {
  if (venue.lat && venue.lng) return Promise.resolve(new kakao.maps.LatLng(venue.lat, venue.lng));
  return new Promise((resolve, reject) => {
    new kakao.maps.services.Geocoder().addressSearch(venue.mapAddress || venue.address, (result, status) => {
      if (status === kakao.maps.services.Status.OK && result[0]) resolve(new kakao.maps.LatLng(result[0].y, result[0].x));
      else reject(new Error('address'));
    });
  });
}

export async function renderKakaoMap(config, box) {
  const key = config.kakaoMapKey;
  if (!key) { box.hidden = true; return; }
  try {
    const kakao = await loadSdk(key);
    await new Promise((r) => kakao.maps.load(r));
    const where = await findPlace(kakao, config.venue);
    box.hidden = false;
    const map = new kakao.maps.Map(box, { center: where, level: 4 });
    map.addControl(new kakao.maps.ZoomControl(), kakao.maps.ControlPosition.RIGHT);
    new kakao.maps.Marker({ map, position: where });
    const label = document.createElement('div');
    label.className = 'map-label';
    label.dataset.bind = 'venue.name'; // 영어로 바꾸면 이름표도 함께 바뀐다(page.js renderText)
    label.textContent = document.querySelector('.venue-name').textContent; // 지도를 받는 사이 말이 바뀌었을 수 있다
    new kakao.maps.CustomOverlay({ map, position: where, content: label, yAnchor: 2.6 });
    // 컴퓨터에서 마우스 휠로 페이지를 내리다 지도가 확대되지 않게 한다(확대는 +/- 버튼과 손가락으로).
    map.setZoomable(false);
    box.addEventListener('touchstart', () => map.setZoomable(true), { once: true, passive: true });
    window.addEventListener('resize', () => { map.relayout(); map.setCenter(where); });
  } catch {
    box.hidden = true;
  }
}
