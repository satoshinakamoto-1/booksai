// 시연용 가짜 데이터. 표 구조는 구현명세.md 4장과 같다.
// 이름, 학번, 전화번호는 모두 지어낸 값이다.
//
// "시연 초기화"를 누르면 이 상태로 돌아간다. 발표 시나리오가 처음부터 되도록
// - 김서연 학생은 아직 맡긴 책이 없다 → 운영자가 '책 받기'로 2권을 등록하면 M-001, M-002가 나온다.
// - 전공(M) 코드 책은 하나도 없다. 다른 학생 책은 교양(G)과 기증(D)만 있다.
// - 기증 책 D-001(심리학개론)이 대여 시연용이다.
// - 정하늘 학생은 저장한 과목이 없다 → 시간표로 찾기를 보여 줄 수 있다.
// - 김서연 학생의 교양 책 G-004를 박지우 학생이 사는 중이다 → 처음부터 '입금 확인' 화면을 보여 줄 수 있다.

import { SCHOOL_EMAIL_DOMAIN } from './config.js';

// 시연용 "오늘". 장터 주간 3일차(수)와 장터 주간 밖 두 가지를 쓴다.
export const MOCK_TODAY = {
  on: '2027-03-03',
  off: '2027-04-14',
};

// 시연에 쓰는 사람과 책
export const DEMO_ROLES = {
  buyer: 'u1',
  seller: 'u2',
  admin: 'a1',
};
export const DEMO_SALE_ISBNS = ['9788900000011', '9788900000028'];
export const DEMO_RENTAL_CODE = 'D-001';

// 시간표로 찾기에서 늘 나오는 과목
export const DEMO_TIMETABLE = [
  { name: '경제학원론', professor: '김도윤', section: '01' },
  { name: '데이터베이스', professor: '이정훈', section: '02' },
  { name: '일반심리학', professor: '최유나', section: '01' },
];

const HOUR = 60 * 60 * 1000;

export function createSeed(now = Date.now()) {
  const ago = (h) => new Date(now - h * HOUR).toISOString();
  const mail = (id) => `${id}@${SCHOOL_EMAIL_DOMAIN}`;

  return {
    version: 4,
    sessionUserId: DEMO_ROLES.admin,
    pendingEmail: null,
    demo: { today: null, closedMarkets: [] },

    profiles: [
      { id: 'u1', email: mail('haneul'), name: '정하늘', student_no: '2025123456', dept: '컴퓨터공학부', phone: '010-2345-6789', phone_consent: true, role: 'student', rent_blocked: false },
      { id: 'u2', email: mail('seoyeon'), name: '김서연', student_no: '2023110234', dept: '경영학과', phone: '010-1234-5678', phone_consent: true, role: 'student', rent_blocked: false },
      { id: 'u3', email: mail('dohyun'), name: '이도현', student_no: '2024130045', dept: '간호학과', phone: '010-9876-5432', phone_consent: true, role: 'student', rent_blocked: false },
      { id: 'u4', email: mail('jiwoo'), name: '박지우', student_no: '2022150321', dept: '상담심리학과', phone: '010-5555-1234', phone_consent: true, role: 'student', rent_blocked: false },
      { id: 'a1', email: mail('staff'), name: '한유진', student_no: '2023140987', dept: '총학생회', phone: '010-3333-7777', phone_consent: true, role: 'admin', rent_blocked: false },
    ],

    locations: [{ id: 'l1', name: '학생회관 1층', is_active: true }],

    markets: [
      { id: 'm1', location_id: 'l1', semester: '2027-1', kind: 'sale_week', starts_on: '2027-03-01', ends_on: '2027-03-05', dropoff_ends_on: '2027-03-04', pickup_ends_on: '2027-03-05' },
      { id: 'm2', location_id: 'l1', semester: '2027-1', kind: 'return_week', starts_on: '2027-06-14', ends_on: '2027-06-18', dropoff_ends_on: null, pickup_ends_on: null },
      { id: 'm3', location_id: 'l1', semester: '2027-2', kind: 'sale_week', starts_on: '2027-08-30', ends_on: '2027-09-03', dropoff_ends_on: '2027-09-02', pickup_ends_on: '2027-09-03' },
    ],

    textbooks: [
      { isbn: '9788900000011', title: '맨큐의 경제학', edition: '8판', author: 'N. 그레고리 맨큐', publisher: '새봄출판', list_price: 38000, cover_url: '' },
      { isbn: '9788900000028', title: '데이터베이스 시스템', edition: '7판', author: '아브라함 실버샤츠 외', publisher: '가람북스', list_price: 42000, cover_url: '' },
      { isbn: '9788900000035', title: '심리학개론', edition: '5판', author: '현성용 외', publisher: '누리출판', list_price: 29000, cover_url: '' },
      { isbn: '9788900000042', title: '미적분학', edition: '9판', author: '제임스 스튜어트', publisher: '새봄출판', list_price: 45000, cover_url: '' },
      { isbn: '9788900000059', title: '간호학개론', edition: '4판', author: '김미영 외', publisher: '푸른의학', list_price: 33000, cover_url: '' },
      { isbn: '9788900000066', title: '성경의 이해', edition: '3판', author: '교목실 엮음', publisher: '삼육대학교 출판부', list_price: 15000, cover_url: '' },
      { isbn: '9788900000073', title: '자료구조와 알고리즘', edition: '2판', author: '이준호', publisher: '가람북스', list_price: 32000, cover_url: '' },
      { isbn: '9788900000080', title: '영양학', edition: '6판', author: '박정아 외', publisher: '누리출판', list_price: 31000, cover_url: '' },
      { isbn: '9788900000097', title: '대학 글쓰기의 기초', edition: '2판', author: '교양교육원 엮음', publisher: '누리출판', list_price: 16000, cover_url: '' },
    ],

    courses: [
      { id: 'c1', code: 'ECO101', name: '경제학원론', professor: '김도윤', dept: '경영학과', semester: '2027-1', is_liberal: false },
      { id: 'c2', code: 'GEN210', name: '생활 속의 경제', professor: '박서진', dept: '교양', semester: '2027-1', is_liberal: true },
      { id: 'c3', code: 'CSE230', name: '데이터베이스', professor: '이정훈', dept: '컴퓨터공학부', semester: '2027-1', is_liberal: false },
      { id: 'c4', code: 'PSY101', name: '일반심리학', professor: '최유나', dept: '상담심리학과', semester: '2027-1', is_liberal: false },
      { id: 'c5', code: 'MAT101', name: '미적분학1', professor: '한승우', dept: '수학교육', semester: '2027-1', is_liberal: false },
      { id: 'c6', code: 'NUR101', name: '간호학개론', professor: '오지현', dept: '간호학과', semester: '2027-1', is_liberal: false },
      { id: 'c7', code: 'LIB100', name: '성경의 이해', professor: '정민호', dept: '교양', semester: '2027-1', is_liberal: true },
      { id: 'c8', code: 'CSE120', name: '자료구조', professor: '이정훈', dept: '컴퓨터공학부', semester: '2027-1', is_liberal: false },
      { id: 'c9', code: 'FNU201', name: '영양학', professor: '서하린', dept: '식품영양학과', semester: '2027-1', is_liberal: false },
      { id: 'c10', code: 'LIB110', name: '대학 글쓰기', professor: '윤가은', dept: '교양', semester: '2027-1', is_liberal: true },
    ],

    course_textbooks: [
      { course_id: 'c1', isbn: '9788900000011' },
      { course_id: 'c2', isbn: '9788900000011' },
      { course_id: 'c3', isbn: '9788900000028' },
      { course_id: 'c4', isbn: '9788900000035' },
      { course_id: 'c5', isbn: '9788900000042' },
      { course_id: 'c6', isbn: '9788900000059' },
      { course_id: 'c7', isbn: '9788900000066' },
      { course_id: 'c8', isbn: '9788900000073' },
      { course_id: 'c9', isbn: '9788900000080' },
      { course_id: 'c10', isbn: '9788900000097' },
    ],

    my_courses: [],

    copies: [
      // 다른 학생이 맡긴 교양 책 (판매 중)
      copy('k1', 'G-001', '9788900000066', 'sale', 'u3', 'clean', 8000),
      copy('k2', 'G-002', '9788900000097', 'sale', 'u4', 'some_notes', 7000),
      copy('k3', 'G-003', '9788900000097', 'sale', 'u3', 'clean', 9000),
      // 김서연이 맡긴 교양 책. 박지우가 사는 중이라 김서연 화면에 '입금 확인'이 보인다.
      copy('k7', 'G-004', '9788900000066', 'sale', 'u2', 'some_notes', 7000, { status: 'on_hold' }),
      // 기증 책 (무료 대여)
      copy('k4', 'D-001', '9788900000035', 'donated', null, 'clean', null),
      copy('k5', 'D-002', '9788900000042', 'donated', null, 'some_notes', null),
      copy('k6', 'D-003', '9788900000059', 'donated', null, 'clean', null),
    ],

    purchases: [
      { id: 'p1', copy_id: 'k7', buyer_id: 'u4', status: 'transfer_reported', hold_until: new Date(now + 1.5 * HOUR).toISOString(), transfer_reported_at: ago(0.3), paid_confirmed_at: null, picked_up_at: null, created_at: ago(0.5) },
    ],
    rentals: [],

    tips: [
      { id: 't1', isbn: '9788900000011', copy_id: null, user_id: 'u3', body: '3장 연습문제가 시험에 많이 나와요', created_at: ago(24 * 100) },
      { id: 't2', isbn: '9788900000035', copy_id: 'k4', user_id: 'u4', body: '단원 끝 요약 표만 정리해도 중간고사 준비가 돼요', created_at: ago(24 * 110) },
      { id: 't3', isbn: '9788900000028', copy_id: null, user_id: 'u2', body: 'SQL 실습 장은 꼭 직접 풀어 보세요', created_at: ago(24 * 90) },
    ],

    // 지난 학기 같은 ISBN 평균 거래가 (가격 권장에 같이 보여 줌)
    past_prices: {
      '9788900000011': 17500,
      '9788900000028': 21000,
      '9788900000042': 23000,
    },

    staff_logs: [],
  };
}

function copy(id, code, isbn, kind, sellerId, condition, price, extra = {}) {
  return {
    id,
    code,
    prev_code: null,
    relabel_done: true,
    isbn,
    kind,
    seller_id: sellerId,
    donor_student_no: null,
    location_id: 'l1',
    condition,
    price,
    photo_url: '',
    donate_if_unsold: false,
    status: 'on_shelf',
    created_at: '2027-02-24T10:00:00.000Z',
    checked_in_at: code ? '2027-03-01T10:00:00.000Z' : null,
    ...extra,
  };
}
