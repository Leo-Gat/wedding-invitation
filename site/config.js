// 청첩장에 들어갈 내용. "[채울 것: …]"을 실제 값으로 바꾸면 화면에 그대로 나온다.
export const CONFIG = {
  // Apps Script 웹 앱 주소. 비워 두면 브라우저 안 가짜 서버로 돈다(화면 확인용).
  apiUrl: '',

  eventDate: '2027-04-24',
  dateText: '2027년 4월 24일 토요일',

  groom: {
    name: '김의신',
    father: '[채울 것: 신랑 아버지 성함]',
    mother: '[채울 것: 신랑 어머니 성함]',
    relation: '아들',
    accounts: [
      { label: '신랑 김의신', bank: '[채울 것: 은행]', number: '[채울 것: 계좌번호]' },
    ],
  },
  bride: {
    name: '이현민',
    father: '[채울 것: 신부 아버지 성함]',
    mother: '[채울 것: 신부 어머니 성함]',
    relation: '딸',
    accounts: [
      { label: '신부 이현민', bank: '[채울 것: 은행]', number: '[채울 것: 계좌번호]' },
    ],
  },

  venue: {
    name: '[채울 것: 예식 장소 이름]',
    address: '[채울 것: 주소]',
    entrance: '[채울 것: 관객이 들어오는 문 안내]',
    transit: '[채울 것: 지하철·버스·주차 안내]',
  },

  greeting: '[채울 것: 인사말]',

  photos: {
    cover: 'img/placeholder-cover.svg',
    groom: 'img/placeholder-groom.svg',
    bride: 'img/placeholder-bride.svg',
    map: 'img/placeholder-map.svg',
    gallery: [1, 2, 3, 4, 5, 6].map((i) => `img/placeholder-gallery-${i}.svg`),
  },
};
