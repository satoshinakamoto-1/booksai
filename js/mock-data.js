// 1단계 시연용 가짜 데이터. 표 구조는 구현명세.md 4장과 같다.
// 이름, 학번, 전화번호는 모두 지어낸 값이다.

import { SCHOOL_EMAIL_DOMAIN } from './config.js';

// 시연용 "오늘". 장터 주간 3일차(수)와 장터 주간 밖 두 가지를 쓴다.
export const MOCK_TODAY = {
  on: '2027-03-03',
  off: '2027-04-14',
};

const HOUR = 60 * 60 * 1000;

export function createSeed(now = Date.now()) {
  const ago = (h) => new Date(now - h * HOUR).toISOString();
  const later = (h) => new Date(now + h * HOUR).toISOString();
  const mail = (id) => `${id}@${SCHOOL_EMAIL_DOMAIN}`;

  return {
    version: 1,
    sessionUserId: 'u1',
    pendingEmail: null,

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
    ],

    my_courses: [
      { user_id: 'u1', course_id: 'c1' },
      { user_id: 'u1', course_id: 'c3' },
      { user_id: 'u1', course_id: 'c4' },
    ],

    copies: [
      // 판매 중 (on_shelf)
      copy('k1', 'M-023', '9788900000011', 'sale', 'u2', 'clean', 18000),
      copy('k2', 'M-031', '9788900000011', 'sale', 'u4', 'some_notes', 15000),
      copy('k4', 'M-040', '9788900000011', 'sale', 'u3', 'many_notes', 10000),
      copy('k3', 'D-004', '9788900000011', 'donated', null, 'clean', null),
      copy('k5', 'M-012', '9788900000028', 'sale', 'u2', 'clean', 22000),
      copy('k6', 'M-015', '9788900000028', 'sale', 'u3', 'some_notes', 19000),
      copy('k8', 'M-050', '9788900000042', 'sale', 'u4', 'clean', 24000),
      copy('k9', 'D-001', '9788900000042', 'donated', null, 'some_notes', null),
      copy('k10', 'G-003', '9788900000066', 'sale', 'u3', 'clean', 8000),
      copy('k21', 'D-007', '9788900000066', 'donated', null, 'some_notes', null, { prev_code: 'G-011', relabel_done: false }),

      // 입고 대기 (registered) — 판매자 본인에게만 보임
      copy('k7', null, '9788900000035', 'sale', 'u4', 'clean', 15000, { status: 'registered' }),
      copy('k22', null, '9788900000042', 'sale', 'u2', 'some_notes', 20000, { status: 'registered' }),
      copy('k23', null, '9788900000011', 'sale', 'u2', 'some_notes', 16000, { status: 'registered', donate_if_unsold: true }),

      // 정하늘(u1)이 사는 중인 책
      copy('k12', 'M-007', '9788900000073', 'sale', 'u2', 'some_notes', 16000, { status: 'on_hold' }),
      copy('k13', 'M-009', '9788900000080', 'sale', 'u4', 'clean', 17000, { status: 'on_hold' }),

      // 정하늘(u1)이 빌린 책
      copy('k14', 'D-006', '9788900000066', 'donated', null, 'clean', null, { status: 'on_hold' }),
      copy('k15', 'D-003', '9788900000073', 'donated', null, 'some_notes', null, { status: 'rented' }),

      // 정하늘(u1)이 파는 책
      copy('k16', null, '9788900000035', 'sale', 'u1', 'clean', 14000, { status: 'registered', donate_if_unsold: true }),
      copy('k17', 'M-018', '9788900000028', 'sale', 'u1', 'clean', 20000),
      copy('k18', 'M-021', '9788900000059', 'sale', 'u1', 'some_notes', 15000, { status: 'on_hold' }),
      copy('k19', 'M-005', '9788900000080', 'sale', 'u1', 'clean', 16000, { status: 'sold' }),

      // 운영자 확인이 필요한 책
      copy('k20', 'M-027', '9788900000042', 'sale', 'u3', 'clean', 25000, { status: 'on_hold' }),
      copy('k11', 'D-002', '9788900000059', 'donated', null, 'clean', null, { status: 'on_hold' }),
    ],

    purchases: [
      { id: 'p1', copy_id: 'k12', buyer_id: 'u1', status: 'holding', hold_until: later(1.53), transfer_reported_at: null, paid_confirmed_at: null, picked_up_at: null, created_at: ago(0.47) },
      { id: 'p2', copy_id: 'k13', buyer_id: 'u1', status: 'paid', hold_until: ago(20), transfer_reported_at: ago(21), paid_confirmed_at: ago(19), picked_up_at: null, created_at: ago(22) },
      { id: 'p3', copy_id: 'k18', buyer_id: 'u3', status: 'transfer_reported', hold_until: later(0.5), transfer_reported_at: ago(1), paid_confirmed_at: null, picked_up_at: null, created_at: ago(1.5) },
      { id: 'p4', copy_id: 'k19', buyer_id: 'u4', status: 'picked_up', hold_until: ago(46), transfer_reported_at: ago(47), paid_confirmed_at: ago(45), picked_up_at: ago(40), created_at: ago(48) },
      { id: 'p5', copy_id: 'k20', buyer_id: 'u4', status: 'transfer_reported', hold_until: ago(29), transfer_reported_at: ago(30), paid_confirmed_at: null, picked_up_at: null, created_at: ago(31) },
      { id: 'p6', copy_id: 'k5', buyer_id: 'u1', status: 'expired', hold_until: ago(26), transfer_reported_at: null, paid_confirmed_at: null, picked_up_at: null, created_at: ago(28) },
    ],

    rentals: [
      { id: 'r1', copy_id: 'k14', user_id: 'u1', status: 'ready', deposit_status: 'paid', due_on: '2027-06-18', picked_up_at: null, returned_at: null, created_at: ago(5) },
      { id: 'r2', copy_id: 'k15', user_id: 'u1', status: 'active', deposit_status: 'paid', due_on: '2027-06-18', picked_up_at: ago(40), returned_at: null, created_at: ago(44) },
      { id: 'r3', copy_id: 'k11', user_id: 'u4', status: 'requested', deposit_status: 'waiting', due_on: '2027-06-18', picked_up_at: null, returned_at: null, created_at: ago(3) },
    ],

    tips: [
      { id: 't1', isbn: '9788900000011', copy_id: 'k3', user_id: 'u3', body: '3장 연습문제가 시험에 많이 나와요', created_at: ago(24 * 100) },
      { id: 't2', isbn: '9788900000011', copy_id: null, user_id: 'u2', body: '그래프 그리는 연습을 미리 해 두면 편해요', created_at: ago(24 * 120) },
      { id: 't3', isbn: '9788900000028', copy_id: null, user_id: 'u2', body: 'SQL 실습 장은 꼭 직접 풀어 보세요', created_at: ago(24 * 90) },
      { id: 't4', isbn: '9788900000073', copy_id: 'k15', user_id: 'u3', body: '책 뒤쪽 의사코드 정리가 요약본으로 좋아요', created_at: ago(24 * 95) },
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
