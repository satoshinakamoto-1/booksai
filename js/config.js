// 공개해도 되는 값만 둔다. 비밀 키(서비스 키, AI 키)는 절대 넣지 않는다.

// 발표 시연용 도구(위쪽 데모 바, 오른쪽 아래 시연 안내)를 보여 줄지.
export const DEMO_MODE = true;

// 1단계: 가짜 데이터로 동작한다. 2단계에서 Supabase 값을 채우고 false로 바꾼다.
export const USE_MOCK = true;
export const SUPABASE_URL = '';
export const SUPABASE_ANON_KEY = '';

// 학교 이메일 도메인. 팀이 실제 도메인을 확인해서 바꾼다.
export const SCHOOL_EMAIL_DOMAIN = 'syu.ac.kr';

// 무료 대여 보증금을 받을 운영 계좌 안내 문구. 운영팀이 실제 계좌로 바꾼다.
export const DEPOSIT_ACCOUNT_TEXT = '운영 계좌 000-000000-00 (예금주 책사이)';

export const LOCATION_NAME = '학생회관 1층';
export const DEPOSIT_AMOUNT = 5000;
export const HOLD_HOURS = 2;              // 구매 선점 시간
export const MAX_HOLDS = 3;               // 동시에 선점할 수 있는 책
export const MAX_RENTALS = 3;             // 한 학기 대여 권수
export const RENTAL_REQUEST_HOURS = 24;   // 보증금 송금 기한
export const TRANSFER_ATTENTION_HOURS = 24; // "송금했어요" 뒤 운영자 확인 필요까지
export const TIP_MAX = 100;
export const PHOTO_MAX_BYTES = 100 * 1024;
