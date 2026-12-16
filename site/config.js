// 청첩장에 들어갈 내용. "[채울 것: …]"을 실제 값으로 바꾸면 화면에 그대로 나온다.
export const CONFIG = {
  // Apps Script 웹 앱 주소. 비워 두면 브라우저 안 가짜 서버로 돈다(화면 확인용).
  apiUrl: 'https://script.google.com/macros/s/AKfycbwmS-On2WR_YOw3N2HKXb5_ear9uwtVu8FcZxO02i4MkydkOuBRwyCSjrllb2IgkS4f/exec',

  // 카카오 개발자 사이트의 JavaScript 키. 비워 두면 움직이는 지도 칸을 숨기고 길찾기 버튼만 보인다.
  kakaoMapKey: 'a1048a5ea171cae4c62e4b932e93b1b7',

  eventDate: '2027-04-24',
  dateText: '2027년 4월 24일 토요일',

  groom: {
    name: '김의신',
    father: '김상만',
    mother: '김려일',
    relation: '아들',
    accounts: [
      { label: '신랑 김의신', bank: '[채울 것: 은행]', number: '[채울 것: 계좌번호]' },
    ],
  },
  bride: {
    name: '이현민',
    father: '이성찬',
    mother: '이미경',
    relation: '딸',
    accounts: [
      { label: '신부 이현민', bank: '[채울 것: 은행]', number: '[채울 것: 계좌번호]' },
    ],
  },

  venue: {
    name: '서울시 어울림플라자',
    address: '서울 강서구 공항대로 489',
    mapQuery: '서울시어울림플라자',
    entrance: '[채울 것: 관객이 들어오는 문 안내]',
    transit: [
      '지하철: 9호선 등촌역 1번 출구에서 걸어서 약 5분',
      '버스: 건물 바로 앞에 정류장이 있어요. 노선은 위 지도 앱에서 확인해 주세요.',
      '자가용: 건물 지하 3~4층 주차장',
      '휠체어 등 이동이 불편하신 분은 어울림플라자 누리집에서 역·정류장부터 동행 도움을 미리 예약하실 수 있어요.',
    ].join('\n'),
  },

  greeting: [
    '서로의 이야기를 오래 들어 온 두 사람이',
    '이제 하나의 이야기를 함께 써 가려 합니다.',
    '',
    '귀한 걸음 하시어',
    '그 첫 장을 함께 열어 주시면',
    '더없는 기쁨으로 간직하겠습니다.',
  ].join('\n'),

  // 사진은 원본을 줄인 웹용 사본(img/). 원본은 따로 보관한다.
  photos: {
    cover: 'img/illustration.jpg',
    gallery: [
      { src: 'img/illustration.jpg', medium: 'img/illustration-m.jpg' },
      ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((i) => ({ src: `img/photo-${i}.jpg`, medium: `img/photo-${i}-m.jpg` })),
    ],
  },
};
