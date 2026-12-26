// 영어 화면 문구. 한국어 원문은 index.html에 있고, data-t(글자)·data-t-label(aria-label)·data-t-alt(그림 설명)의 이름으로 짝을 찾는다.
// 이름·장소·인사말은 config.js의 en에 있다.
// 공연·전시 안내에 똑같이 붙는 부탁
const RSVP_NOTE = 'So that we can prepare your seats and meals with care, please be sure to tell us your party size and schedule through “RSVP” below.';

export const EN = {
  title: 'Hyunmin Lee & Euishin Kim are getting married',
  footer: 'Hyunmin Lee · Euishin Kim',
  'cover.alt': 'Illustration of Hyunmin Lee and Euishin Kim',

  time: 'Time',
  place: 'Place',
  'both.intro': `Our wedding unfolds in two parts.
Please join us at the time
and in the way that suits you best.`,
  'part1.title': 'Part 1. The Performance',
  'part1.time': '2:00 – 3:30 PM',
  'part1.place': 'Building B, B1 — Theater (enter\u00a0via\u00a01F\u00a0lobby)',
  'part1.note': `The performance runs for about 90 minutes, followed by a meal.

${RSVP_NOTE}`,
  'part2.title': 'Part 2. The Exhibition',
  'part2.note': `The meal is served until 6 PM. Please feel free to arrive by 5 PM so you can relax and enjoy your meal.

${RSVP_NOTE}`,

  'exhibition.intro': `We warmly invite you
to a small exhibition of our story.
Come whenever suits you
and celebrate with us.`,
  'exhibition.title': 'The Wedding Exhibition',
  'exhibition.time': '4:00 – 6:00 PM',
  'exhibition.place': 'Building B, 1F — Theater lobby',
  'exhibition.note': `A meal prepared with care is served until 6 PM. Please feel free to arrive by 5 PM so you can relax and enjoy your meal.

${RSVP_NOTE}`,

  'couple.title': 'Bride & Groom',
  bride: 'Bride',
  groom: 'Groom',
  'bride.alt': 'Drawing of the bride, Hyunmin Lee',
  'groom.alt': 'Drawing of the groom, Euishin Kim',

  'gallery.label': 'Photos',
  'photo.prev': 'Previous photo',
  'photo.next': 'Next photo',
  close: 'Close',

  'address.copy': 'Copy address',
  'map.label': 'Map of Seoul Eoullim Plaza',
  'map.kakao': 'KakaoMap',
  'map.naver': 'NAVER Map',
  'map.tmap': 'TMAP',
  'entry.title': 'How to enter',
  'entry.lobby': '· Please come to the 1F lobby (Theater) of Building B.',
  'entry.sub': '(From the parking lot or the main gate, please follow the signs to Building B.)',
  'subway.title': 'Subway',
  subway: 'Line 9, Deungchon Station, Exit 1. 5 min walk.',
  'bus.title': 'Bus',
  bus: 'The stop is right in front of the building, 1 min walk. Please check the map apps above for routes.',
  'car.title': 'Car',
  car: 'Search for “서울시 어울림플라자” in your navigation app. Parking is on levels B3–B4 of the building.',
  'wheelchair.title': 'Wheelchair access',
  wheelchair: 'If you need mobility assistance, you can book an escort from the station or bus stop in advance on the Eoullim Plaza website.',

  'account.title': 'Wedding Gifts',
  'bride.side': 'Bride’s side',
  'groom.side': 'Groom’s side',
  'donation.title': 'Sharing the Joy',
  'donation.intro': `To mark our wedding, we will donate part
of your wedding gifts to the two organizations below.`,
  'account.note': 'The venue is unable to accept flower wreaths, so we kindly ask you not to send them. Your warm wishes are more than enough.',
};
