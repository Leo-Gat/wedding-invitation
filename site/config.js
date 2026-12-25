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
    address: '서울시 강서구 공항대로 489',
    mapAddress: '서울 강서구 공항대로 489', // 카카오 지도가 위치를 찾을 때 쓰는 공식 표기
    mapQuery: '서울시어울림플라자',
  },

  greeting: [
    '오래도록 서로의 이야기를 들어 온 두 사람이',
    '이제 하나의 이야기를 시작합니다.',
    '그 첫 장을 함께 열어 주시면 더없는 기쁨이겠습니다.',
  ].join('\n'),

  // 결혼을 기념해 후원할 곳. 동그란 로고를 누르면 고른 이유와 홈페이지 링크가 팝업으로 뜬다.
  donations: [
    {
      name: '홀트아동복지회',
      logo: 'img/logo-holt.png',
      url: 'https://love.holt.or.kr/',
      reason: '모든 아이가 따뜻한 품에서 자라기를 바랍니다.\n새로운 가정을 시작하는 날, 가정의 온기가 필요한\n아이들과 기쁨을 나누고 싶었습니다.',
    },
    {
      name: '동물권행동 카라',
      logo: 'img/logo-kara.svg',
      url: 'https://www.ekara.org/',
      reason: '말로 아픔을 전하지 못하는 동물들의 삶도\n소중히 여기는 가정을 꾸리고 싶습니다.\n그 마음을 담아 작은 힘을 보태려 합니다.',
    },
  ],

  // 사진은 원본을 줄인 웹용 사본(img/). 원본은 따로 보관한다. 순서는 배열 순서(12/18: 7·8 바꿈, 7은 재보정본, 10·11 사이에 14 → 화면 11번째(14)를 13번째 뒤로).
  photos: {
    cover: 'img/illustration.webp',
    gallery: [1, 2, 3, 4, 5, 6, 8, 7, 9, 10, 11, 12, 14, 13].map((i) => ({ src: `img/photo-${i}.jpg`, medium: `img/photo-${i}-m.jpg` })),
  },

  // 영어 화면에서 위 내용 대신 쓰는 값. 여기 없는 것(계좌번호 등)은 위의 값을 그대로 쓴다.
  // 표지·제목·꼬리말처럼 여기 없는 영어 문구는 en.js에 있다.
  en: {
    coverNames: 'Hyunmin & Euishin',
    dateText: 'Saturday, April 24, 2027',
    groom: {
      name: 'Euishin Kim',
      father: 'Sangman Kim',
      mother: 'Ryeoil Kim',
      relation: 'Son',
      accounts: [{ label: 'Groom, Euishin Kim', bank: '[채울 것: 은행 영어 이름]' }],
    },
    bride: {
      name: 'Hyunmin Lee',
      father: 'Seongchan Lee',
      mother: 'Mikyung Lee',
      relation: 'Daughter',
      accounts: [{ label: 'Bride, Hyunmin Lee', bank: '[채울 것: 은행 영어 이름]' }],
    },
    venue: {
      name: 'Seoul Eoullim Plaza',
      address: '489 Gonghang-daero, Gangseo-gu, Seoul',
    },
    donations: [
      {
        name: 'Holt Children’s Services',
        reason: 'We hope every child can grow up in loving arms.\nOn the day we begin a family of our own, we wanted to share our joy with children who need the warmth of a home.',
      },
      {
        name: 'KARA Animal Rights',
        reason: 'We want to build a home that also cherishes the lives of animals, who cannot put their pain into words.\nWith that in mind, we would like to lend a small hand.',
      },
    ],
    greeting: [
      'Two people who have long listened',
      'to each other’s stories',
      'are now beginning one of their own.',
      'It would be our greatest joy',
      'to have you open the first chapter with us.',
    ].join('\n'),
  },
};
