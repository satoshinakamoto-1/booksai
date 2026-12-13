// 데이터 통신은 모두 이 파일에서 한다.
// 지금은 Supabase 대신 가짜 데이터(mock-data.js)를 localStorage에 두고 쓴다.
// 새로고침하거나 페이지를 옮겨도 상태가 남는다. "시연 초기화"로 처음 상태로 돌린다.
// 2단계부터 함수 이름과 돌려주는 모양은 그대로 두고 안쪽만 Supabase 호출로 바꾼다.

import { createSeed, MOCK_TODAY, DEMO_ROLES, DEMO_SALE_ISBNS, DEMO_RENTAL_CODE, DEMO_TIMETABLE } from './mock-data.js';
import {
  SCHOOL_EMAIL_DOMAIN, LOCATION_NAME, HOLD_HOURS, MAX_HOLDS, MAX_RENTALS,
  RENTAL_REQUEST_HOURS, TRANSFER_ATTENTION_HOURS, TIP_MAX, DEPOSIT_AMOUNT,
} from './config.js';

const STORE_KEY = 'booksai-mock-v4';
const SEED_VERSION = 4;
export const DATA_CHANGE_EVENT = 'booksai:datachange';
const MARKET_KEY = 'booksai-market';
const HOUR = 60 * 60 * 1000;
const ADMIN_ID = 'a1';

// ?market=off 로 "장터 주간 밖" 화면을 볼 수 있다. ?market=on 으로 되돌린다.
const marketParam = new URLSearchParams(location.search).get('market');
if (marketParam === 'on' || marketParam === 'off') localStorage.setItem(MARKET_KEY, marketParam);

let db = loadDb();

function loadDb() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      if (data.version === SEED_VERSION) return data;
    }
  } catch (err) {
    console.error('가짜 데이터를 읽지 못했어요', err);
  }
  const seed = createSeed(Date.now());
  localStorage.setItem(STORE_KEY, JSON.stringify(seed));
  return seed;
}

function saveDb() {
  localStorage.setItem(STORE_KEY, JSON.stringify(db));
  window.dispatchEvent(new Event(DATA_CHANGE_EVENT));
}

// 다른 탭에서 바꾼 내용도 따라간다.
window.addEventListener('storage', (e) => {
  if (e.key !== STORE_KEY) return;
  db = loadDb();
  window.dispatchEvent(new Event(DATA_CHANGE_EVENT));
});

// 네트워크처럼 조금 늦게, 복사본을 돌려준다.
function respond(value, ms = 120) {
  return new Promise((resolve) => setTimeout(() => resolve(value === undefined ? undefined : structuredClone(value)), ms));
}

function userError(message) {
  const err = new Error(message);
  err.userMessage = message;
  return err;
}

const nowIso = () => new Date().toISOString();
const byId = (list, id) => list.find((x) => x.id === id);
const findTextbook = (isbn) => db.textbooks.find((t) => t.isbn === isbn);
const findProfile = (id) => db.profiles.find((p) => p.id === id);

function logStaff(action, targetId) {
  db.staff_logs.push({ id: `s${db.staff_logs.length + 1}`, admin_id: ADMIN_ID, action, target_id: targetId, created_at: nowIso() });
}

// ---------- 시간과 장터 ----------

function marketMode() {
  return localStorage.getItem(MARKET_KEY) === 'off' ? 'off' : 'on';
}

function todayIso() {
  return db.demo?.today || MOCK_TODAY[marketMode()];
}

// 마감 처리한 장터 주간은 끝난 것으로 본다.
function currentSaleWeek() {
  const today = todayIso();
  const closed = db.demo?.closedMarkets || [];
  return db.markets.find((m) => m.kind === 'sale_week' && m.starts_on <= today && today <= m.ends_on && !closed.includes(m.id)) || null;
}

function currentSemester() {
  return '2027-1';
}

// 시간이 지난 선점과 보증금 대기 신청을 정리한다 (2단계부터는 서버에서 처리).
function sweepExpired() {
  const now = Date.now();
  let changed = false;
  for (const p of db.purchases) {
    if (p.status === 'holding' && new Date(p.hold_until).getTime() <= now) {
      p.status = 'expired';
      const c = byId(db.copies, p.copy_id);
      if (c && c.status === 'on_hold') c.status = 'on_shelf';
      changed = true;
    }
  }
  for (const r of db.rentals) {
    if (r.status === 'requested' && new Date(r.created_at).getTime() + RENTAL_REQUEST_HOURS * HOUR <= now) {
      r.status = 'expired';
      const c = byId(db.copies, r.copy_id);
      if (c && c.status === 'on_hold') c.status = 'on_shelf';
      changed = true;
    }
  }
  if (changed) saveDb();
}

export function getMarketStatus() {
  const today = todayIso();
  const week = currentSaleWeek();
  const upcoming = db.markets
    .filter((m) => m.starts_on > today)
    .sort((a, b) => a.starts_on.localeCompare(b.starts_on));
  const nextSaleWeek = upcoming.find((m) => m.kind === 'sale_week') || null;
  const dayIndex = week ? Math.round((toDate(today) - toDate(week.starts_on)) / (24 * HOUR)) + 1 : null;
  return respond({
    today,
    location: LOCATION_NAME,
    inSaleWeek: Boolean(week),
    dayIndex,
    saleWeek: week,
    dropoffOpen: Boolean(week && today <= week.dropoff_ends_on),
    nextEvent: upcoming[0] || null,
    nextSaleWeek,
    returnDueOn: dueDateForSemester(),
  }, 60);
}

function toDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function dueDateForSemester() {
  const rw = db.markets.find((m) => m.kind === 'return_week' && m.semester === currentSemester());
  return rw ? rw.ends_on : null;
}

export function resetMockData() {
  localStorage.removeItem(STORE_KEY);
  localStorage.removeItem(MARKET_KEY);
  db = loadDb();
  window.dispatchEvent(new Event(DATA_CHANGE_EVENT));
  return respond(true, 0);
}

// ---------- 로그인과 프로필 ----------

function sessionUser() {
  return db.sessionUserId ? findProfile(db.sessionUserId) || null : null;
}

function requireUser() {
  const user = sessionUser();
  if (!user) throw userError('로그인이 필요해요');
  return user;
}

export function getCurrentUser() {
  return respond(sessionUser(), 40);
}

export async function sendMagicLink(email) {
  const clean = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+$/.test(clean)) throw userError('이메일 주소를 확인해 주세요');
  if (!clean.endsWith(`@${SCHOOL_EMAIL_DOMAIN}`)) throw userError(`@${SCHOOL_EMAIL_DOMAIN} 학교 메일만 쓸 수 있어요`);
  db.pendingEmail = clean;
  saveDb();
  return respond({ email: clean }, 400);
}

// 시연용: 메일 속 링크를 누른 것처럼 로그인한다.
export async function openMockMagicLink() {
  if (!db.pendingEmail) throw userError('먼저 이메일을 입력해 주세요');
  const existing = db.profiles.find((p) => p.email === db.pendingEmail);
  if (existing) {
    db.sessionUserId = existing.id;
    db.pendingEmail = null;
    saveDb();
    return respond({ needsProfile: false, user: existing });
  }
  return respond({ needsProfile: true, email: db.pendingEmail });
}

export async function saveProfile({ name, studentNo, dept, phone, phoneConsent }) {
  if (!db.pendingEmail && !sessionUser()) throw userError('다시 로그인해 주세요');
  if (!name?.trim() || !studentNo?.trim() || !dept?.trim() || !phone?.trim()) throw userError('모든 칸을 채워 주세요');
  if (!/^\d{10}$/.test(studentNo.trim())) throw userError('학번 10자리를 확인해 주세요');
  if (!/^010-\d{4}-\d{4}$/.test(phone.trim())) throw userError('전화번호를 확인해 주세요');
  if (!phoneConsent) throw userError('전화번호 공개에 동의해 주세요');
  const profile = {
    id: `u${db.profiles.length + 1}${Date.now().toString(36).slice(-3)}`,
    email: db.pendingEmail,
    name: name.trim(),
    student_no: studentNo.trim(),
    dept: dept.trim(),
    phone: phone.trim(),
    phone_consent: true,
    role: 'student',
    rent_blocked: false,
  };
  db.profiles.push(profile);
  db.sessionUserId = profile.id;
  db.pendingEmail = null;
  saveDb();
  return respond(profile);
}

// 시연용: 아직 아무도 안 쓴 학교 메일과 예시 프로필을 하나 만든다.
const SIGNUP_SAMPLES = [
  ['이도윤', '경영학과'], ['최민준', '컴퓨터공학부'], ['윤지아', '간호학과'], ['오세린', '상담심리학과'], ['장우진', '체육학과'],
];
export async function getDemoSignupSample() {
  const used = new Set(db.profiles.map((p) => p.email));
  let n = 1;
  while (used.has(`new${n}@${SCHOOL_EMAIL_DOMAIN}`)) n += 1;
  const [name, dept] = SIGNUP_SAMPLES[(n - 1) % SIGNUP_SAMPLES.length];
  const tail = String(1000 + ((n * 2371) % 9000)).padStart(4, '0');
  return respond({
    email: `new${n}@${SCHOOL_EMAIL_DOMAIN}`,
    name, dept,
    studentNo: `2027${String(110000 + n).slice(-6)}`,
    phone: `010-${String(5000 + n).slice(-4)}-${tail}`,
  }, 0);
}

export function signOut() {
  db.sessionUserId = null;
  saveDb();
  return respond(true, 40);
}

// ---------- 교재와 재고 ----------

function stockOf(isbn) {
  const shelf = db.copies.filter((c) => c.isbn === isbn && c.status === 'on_shelf');
  return {
    sale: shelf.filter((c) => c.kind === 'sale').length,
    rent: shelf.filter((c) => c.kind === 'donated').length,
  };
}

function coursesOf(isbn) {
  const ids = db.course_textbooks.filter((ct) => ct.isbn === isbn).map((ct) => ct.course_id);
  return db.courses.filter((c) => ids.includes(c.id));
}

function textbooksOfCourse(courseId) {
  return db.course_textbooks.filter((ct) => ct.course_id === courseId).map((ct) => findTextbook(ct.isbn)).filter(Boolean);
}

// 다른 사람에게 보여도 되는 책 정보만 남긴다 (seller_id 제외).
function publicCopy(c, me) {
  return {
    id: c.id, code: c.code, isbn: c.isbn, kind: c.kind, condition: c.condition,
    price: c.price, photo_url: c.photo_url, status: c.status,
    isMine: Boolean(me && c.seller_id === me.id),
  };
}

export async function getMyCourseTextbooks() {
  sweepExpired();
  const user = sessionUser();
  if (!user) return respond(null);
  const rows = [];
  for (const mc of db.my_courses.filter((m) => m.user_id === user.id)) {
    const course = byId(db.courses, mc.course_id);
    if (!course) continue;
    for (const tb of textbooksOfCourse(course.id)) rows.push({ course, textbook: tb, stock: stockOf(tb.isbn) });
  }
  return respond(rows);
}

export async function searchTextbooks(query) {
  sweepExpired();
  const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, '');
  const q = norm(query);
  const results = db.textbooks
    .map((tb) => ({ textbook: tb, courses: coursesOf(tb.isbn), stock: stockOf(tb.isbn) }))
    .filter(({ textbook, courses }) => {
      if (!q) return true;
      const hay = [textbook.title, textbook.author, textbook.isbn, ...courses.flatMap((c) => [c.name, c.professor, c.code])];
      return hay.some((h) => norm(h).includes(q));
    })
    .sort((a, b) => (b.stock.sale + b.stock.rent) - (a.stock.sale + a.stock.rent));
  return respond(results, 150);
}

export async function getTextbookDetail(isbn) {
  sweepExpired();
  const tb = findTextbook(isbn);
  if (!tb) throw userError('교재를 찾지 못했어요');
  const me = sessionUser();
  const copies = db.copies
    .filter((c) => c.isbn === isbn && c.status === 'on_shelf')
    .sort((a, b) => (a.kind === b.kind ? (a.price || 0) - (b.price || 0) : a.kind === 'sale' ? -1 : 1))
    .map((c) => publicCopy(c, me));
  const tips = db.tips
    .filter((t) => t.isbn === isbn)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((t) => ({ id: t.id, body: t.body, created_at: t.created_at }));
  return respond({ textbook: tb, courses: coursesOf(isbn), copies, tips });
}

// ---------- 시간표 (AI는 7단계에서 Edge Function으로) ----------

export async function extractCoursesFromTimetable(file) {
  if (!file) throw userError('시간표 사진을 골라 주세요');
  if (!file.type.startsWith('image/')) throw userError('이미지 파일만 올릴 수 있어요');
  // 데모 결과: 어떤 이미지를 올려도 미리 정해 둔 과목 3개가 나온다.
  const items = DEMO_TIMETABLE.map((f) => {
    const course = db.courses.find((c) => c.name === f.name);
    return {
      extracted: f,
      course: course || null,
      textbooks: course ? textbooksOfCourse(course.id).map((tb) => ({ textbook: tb, stock: stockOf(tb.isbn) })) : [],
    };
  });
  return respond({ isDemo: true, items }, 1400);
}

export async function saveMyCourses(courseIds) {
  const user = requireUser();
  for (const id of courseIds) {
    if (!db.my_courses.some((m) => m.user_id === user.id && m.course_id === id)) {
      db.my_courses.push({ user_id: user.id, course_id: id });
    }
  }
  saveDb();
  return respond(true);
}

// ---------- 구매 ----------

export async function startPurchase(copyId) {
  sweepExpired();
  const user = requireUser();
  const c = byId(db.copies, copyId);
  if (!c || c.kind !== 'sale') throw userError('판매 중인 책이 아니에요');
  if (c.seller_id === user.id) throw userError('내가 올린 책은 살 수 없어요');
  if (c.status !== 'on_shelf') throw userError('방금 다른 사람이 먼저 잡았어요');
  const active = db.purchases.filter((p) => p.buyer_id === user.id && ['holding', 'transfer_reported'].includes(p.status));
  if (active.length >= MAX_HOLDS) throw userError(`동시에 ${MAX_HOLDS}권까지 잡아 둘 수 있어요`);
  const purchase = {
    id: `p${Date.now().toString(36)}`,
    copy_id: c.id,
    buyer_id: user.id,
    status: 'holding',
    hold_until: new Date(Date.now() + HOLD_HOURS * HOUR).toISOString(),
    transfer_reported_at: null,
    paid_confirmed_at: null,
    picked_up_at: null,
    created_at: nowIso(),
  };
  c.status = 'on_hold';
  db.purchases.push(purchase);
  saveDb();
  return respond(purchase);
}

function myPurchase(purchaseId, user) {
  const p = byId(db.purchases, purchaseId);
  if (!p || p.buyer_id !== user.id) throw userError('구매 내역을 찾지 못했어요');
  return p;
}

export async function reportTransfer(purchaseId) {
  sweepExpired();
  const user = requireUser();
  const p = myPurchase(purchaseId, user);
  if (p.status !== 'holding') throw userError('선점 시간이 끝나서 송금 알림을 보낼 수 없어요');
  p.status = 'transfer_reported';
  p.transfer_reported_at = nowIso();
  saveDb();
  return respond(p);
}

export async function cancelPurchase(purchaseId) {
  sweepExpired();
  const user = requireUser();
  const p = myPurchase(purchaseId, user);
  if (p.status !== 'holding') throw userError('지금은 취소할 수 없어요. 운영자에게 문의해 주세요');
  p.status = 'cancelled';
  const c = byId(db.copies, p.copy_id);
  if (c && c.status === 'on_hold') c.status = 'on_shelf';
  saveDb();
  return respond(p);
}

// 판매자가 입금을 확인한다.
export async function confirmPayment(purchaseId) {
  sweepExpired();
  const user = requireUser();
  const p = byId(db.purchases, purchaseId);
  const c = p && byId(db.copies, p.copy_id);
  if (!p || !c || c.seller_id !== user.id) throw userError('구매 내역을 찾지 못했어요');
  if (!['holding', 'transfer_reported'].includes(p.status)) throw userError('입금 확인을 할 수 없는 상태예요');
  p.status = 'paid';
  p.paid_confirmed_at = nowIso();
  saveDb();
  return respond(p);
}

// 구매자에게 판매자 이름(가림)과 전화번호를 준다. 진행 중일 때만 번호가 있다.
// 2단계에서 get_seller_phone(purchase_id) RPC로 바꾼다.
function sellerInfoFor(purchase) {
  const c = byId(db.copies, purchase.copy_id);
  const seller = c && findProfile(c.seller_id);
  const visible = ['holding', 'transfer_reported', 'paid'].includes(purchase.status);
  return { name: seller?.name || '', phone: visible ? seller?.phone || '' : null };
}

export async function getMyPurchases() {
  sweepExpired();
  const user = requireUser();
  const list = db.purchases
    .filter((p) => p.buyer_id === user.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((p) => {
      const c = byId(db.copies, p.copy_id);
      return { ...p, copy: publicCopy(c, user), textbook: findTextbook(c.isbn), seller: sellerInfoFor(p) };
    });
  return respond(list);
}

// ---------- 판매 ----------

// 판매 책은 학생이 미리 등록하지 않는다. 운영자가 학생회관에서 받으며 등록한다(intakeCopy).

// ISBN으로 교재를 찾는다. 학생의 가격 미리 보기와 운영자 입고 등록이 같이 쓴다.
export async function getTextbookByIsbn(isbn) {
  const clean = String(isbn || '').replace(/[^0-9Xx]/g, '');
  if (!/^(\d{13}|\d{9}[\dXx])$/.test(clean)) throw userError('ISBN 13자리를 확인해 주세요');
  const tb = findTextbook(clean);
  if (!tb) throw userError('아직 등록되지 않은 교재예요. 운영자에게 알려 주세요');
  return respond({
    textbook: tb,
    courses: coursesOf(tb.isbn),
    pastAveragePrice: db.past_prices[tb.isbn] || null,
    suggestedPrefix: suggestedPrefix(tb.isbn),
  }, 250);
}

export async function withdrawCopy(copyId) {
  const user = requireUser();
  const c = byId(db.copies, copyId);
  if (!c || c.seller_id !== user.id) throw userError('책을 찾지 못했어요');
  if (c.status !== 'on_shelf') throw userError('거래 중인 책은 취소할 수 없어요');
  c.status = 'withdrawn';
  saveDb();
  return respond(c);
}

export async function getMySales() {
  sweepExpired();
  const user = requireUser();
  const market = currentSaleWeek();
  const marketEnded = !market; // 1단계: 장터 주간 밖이면 마감된 것으로 본다
  const list = db.copies
    .filter((c) => c.seller_id === user.id && c.status !== 'withdrawn')
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((c) => {
      const p = db.purchases
        .filter((x) => x.copy_id === c.id && !['expired', 'cancelled'].includes(x.status))
        .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
      const buyer = p && findProfile(p.buyer_id);
      return {
        copy: c,
        textbook: findTextbook(c.isbn),
        purchase: p ? { id: p.id, status: p.status, transfer_reported_at: p.transfer_reported_at, buyerName: buyer?.name || '' } : null,
        needsPickupBack: marketEnded && c.status === 'on_shelf' && c.kind === 'sale' && !c.donate_if_unsold,
      };
    });
  return respond(list);
}

// ---------- 무료 대여 ----------

export async function requestRental(copyId) {
  sweepExpired();
  const user = requireUser();
  if (!currentSaleWeek()) throw userError('다음 장터 주간에 신청할 수 있어요');
  if (user.rent_blocked) throw userError('반납하지 않은 책이 있어서 무료 대여를 쓸 수 없어요');
  const c = byId(db.copies, copyId);
  if (!c || c.kind !== 'donated') throw userError('무료 대여 책이 아니에요');
  if (c.status !== 'on_shelf') throw userError('방금 다른 사람이 먼저 신청했어요');
  const mine = db.rentals.filter((r) => r.user_id === user.id && !['expired'].includes(r.status) && r.due_on === dueDateForSemester());
  if (mine.length >= MAX_RENTALS) throw userError(`한 학기에 ${MAX_RENTALS}권까지 빌릴 수 있어요`);
  if (mine.some((r) => byId(db.copies, r.copy_id)?.isbn === c.isbn)) throw userError('같은 교재는 1권만 빌릴 수 있어요');
  const rental = {
    id: `r${Date.now().toString(36)}`,
    copy_id: c.id,
    user_id: user.id,
    status: 'requested',
    deposit_status: 'waiting',
    due_on: dueDateForSemester(),
    picked_up_at: null,
    returned_at: null,
    created_at: nowIso(),
  };
  c.status = 'on_hold';
  db.rentals.push(rental);
  saveDb();
  return respond(rental);
}

export async function cancelRental(rentalId) {
  const user = requireUser();
  const r = byId(db.rentals, rentalId);
  if (!r || r.user_id !== user.id) throw userError('대여 내역을 찾지 못했어요');
  if (r.status !== 'requested') throw userError('지금은 취소할 수 없어요. 운영자에게 문의해 주세요');
  r.status = 'expired';
  const c = byId(db.copies, r.copy_id);
  if (c && c.status === 'on_hold') c.status = 'on_shelf';
  saveDb();
  return respond(r);
}

export async function getMyRentals() {
  sweepExpired();
  const user = requireUser();
  const list = db.rentals
    .filter((r) => r.user_id === user.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((r) => {
      const c = byId(db.copies, r.copy_id);
      const hasTip = db.tips.some((t) => t.copy_id === r.copy_id && t.user_id === user.id);
      return { ...r, copy: publicCopy(c, user), textbook: findTextbook(c.isbn), hasTip };
    });
  return respond({ rentals: list, rentBlocked: user.rent_blocked, inSaleWeek: Boolean(currentSaleWeek()), today: todayIso() });
}

export async function addTip({ rentalId, body }) {
  const user = requireUser();
  const text = String(body || '').trim();
  if (!text) throw userError('팁을 적어 주세요');
  if (text.length > TIP_MAX) throw userError(`팁은 ${TIP_MAX}자까지 쓸 수 있어요`);
  const r = byId(db.rentals, rentalId);
  if (!r || r.user_id !== user.id) throw userError('대여 내역을 찾지 못했어요');
  const c = byId(db.copies, r.copy_id);
  db.tips.push({ id: `t${Date.now().toString(36)}`, isbn: c.isbn, copy_id: c.id, user_id: user.id, body: text, created_at: nowIso() });
  saveDb();
  return respond(true);
}

// ---------- 운영자 ----------

function staffPerson(profile) {
  if (!profile) return null;
  return { name: profile.name, last4: profile.phone.replace(/\D/g, '').slice(-4) };
}

function suggestedPrefix(isbn) {
  return coursesOf(isbn).some((c) => !c.is_liberal) ? 'M' : 'G';
}

export async function getDashboardCounts() {
  sweepExpired();
  const rw = dueDateForSemester();
  const today = todayIso();
  const soon = (iso) => (toDate(iso) - toDate(today)) / (24 * HOUR) <= 7;
  return respond({
    onShelf: db.copies.filter((c) => c.status === 'on_shelf' && c.kind === 'sale').length,
    rentable: db.copies.filter((c) => c.status === 'on_shelf' && c.kind === 'donated').length,
    purchasing: db.purchases.filter((p) => ['holding', 'transfer_reported'].includes(p.status)).length,
    readyToPickUp: db.purchases.filter((p) => p.status === 'paid').length + db.rentals.filter((r) => r.status === 'ready').length,
    pickedUp: db.purchases.filter((p) => p.status === 'picked_up').length,
    renting: db.rentals.filter((r) => r.status === 'active').length,
    returnWaiting: db.rentals.filter((r) => r.status === 'active' && rw && soon(r.due_on)).length,
  });
}

// 대시보드 목록: 책마다 지금 진행 중인 거래와 할 수 있는 처리를 묶는다.
function buildAdminItems() {
  const items = [];
  for (const c of db.copies) {
    if (['withdrawn'].includes(c.status)) continue;
    const tb = findTextbook(c.isbn);
    const seller = staffPerson(findProfile(c.seller_id));
    const p = db.purchases
      .filter((x) => x.copy_id === c.id && ['holding', 'transfer_reported', 'paid', 'picked_up'].includes(x.status))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
    const r = db.rentals
      .filter((x) => x.copy_id === c.id && ['requested', 'ready', 'active', 'returned'].includes(x.status))
      .filter((x) => !(x.status === 'returned' && x.deposit_status !== 'paid'))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
    const item = {
      copyId: c.id, code: c.code, prevCode: c.prev_code, kind: c.kind, copyStatus: c.status,
      title: `${tb.title} ${tb.edition}`, price: c.price, seller,
      suggestedPrefix: suggestedPrefix(c.isbn),
      courses: coursesOf(c.isbn).map((x) => ({ name: x.name, is_liberal: x.is_liberal })),
      purchase: null, rental: null, action: null,
    };
    if (p && c.status !== 'sold' && c.status !== 'on_shelf') {
      item.purchase = { id: p.id, status: p.status, buyer: staffPerson(findProfile(p.buyer_id)), transfer_reported_at: p.transfer_reported_at };
      if (p.status === 'paid') item.action = 'completePickup';
    }
    if (p && p.status === 'picked_up' && c.status === 'sold') {
      item.purchase = { id: p.id, status: p.status, buyer: staffPerson(findProfile(p.buyer_id)) };
    }
    if (r) {
      item.rental = { id: r.id, status: r.status, deposit_status: r.deposit_status, user: staffPerson(findProfile(r.user_id)), due_on: r.due_on };
      item.action = { requested: 'confirmDeposit', ready: 'completeRentalPickup', active: 'confirmReturn', returned: 'refundDeposit' }[r.status];
    }
    items.push(item);
  }
  return items;
}

export async function searchAdminItems(query) {
  sweepExpired();
  const q = String(query || '').trim().toLowerCase().replace(/\s+/g, '');
  let items = buildAdminItems();
  if (q) {
    items = items.filter((it) => {
      const people = [it.seller, it.purchase?.buyer, it.rental?.user].filter(Boolean);
      const hay = [it.code, it.prevCode, ...people.flatMap((p) => [p.name, p.last4])].filter(Boolean).map((s) => s.toLowerCase());
      return hay.some((h) => h.includes(q));
    });
  } else {
    items = items.filter((it) => it.action);
  }
  const order = { completePickup: 0, confirmDeposit: 2, completeRentalPickup: 0, confirmReturn: 3, refundDeposit: 2 };
  items.sort((a, b) => (order[a.action] ?? 9) - (order[b.action] ?? 9));
  return respond(items, 150);
}

export async function getAttentionItems() {
  sweepExpired();
  const limit = Date.now() - TRANSFER_ATTENTION_HOURS * HOUR;
  const transfers = db.purchases
    .filter((p) => p.status === 'transfer_reported' && new Date(p.transfer_reported_at).getTime() <= limit)
    .map((p) => {
      const c = byId(db.copies, p.copy_id);
      const tb = findTextbook(c.isbn);
      return {
        purchaseId: p.id, code: c.code, title: `${tb.title} ${tb.edition}`, price: c.price,
        transfer_reported_at: p.transfer_reported_at,
        buyer: staffPerson(findProfile(p.buyer_id)), seller: staffPerson(findProfile(c.seller_id)),
      };
    });
  const relabels = db.copies
    .filter((c) => c.prev_code && !c.relabel_done)
    .map((c) => {
      const tb = findTextbook(c.isbn);
      return { copyId: c.id, code: c.code, prevCode: c.prev_code, title: `${tb.title} ${tb.edition}` };
    });
  return respond({ transfers, relabels });
}

// 운영자가 연락하려고 전체 번호를 볼 때. 기록을 남긴다.
export async function revealPhoneForStaff(purchaseId, who) {
  const p = byId(db.purchases, purchaseId);
  if (!p) throw userError('구매 내역을 찾지 못했어요');
  const c = byId(db.copies, p.copy_id);
  const person = findProfile(who === 'buyer' ? p.buyer_id : c.seller_id);
  logStaff(`reveal_phone_${who}`, p.id);
  saveDb();
  return respond(person?.phone || '');
}

function nextCode(prefix) {
  const used = db.copies
    .flatMap((c) => [c.code, c.prev_code])
    .filter((code) => code && code.startsWith(`${prefix}-`))
    .map((code) => Number(code.slice(2)));
  const next = (used.length ? Math.max(...used) : 0) + 1;
  return `${prefix}-${String(next).padStart(3, '0')}`;
}

// 책을 맡기러 온 학생 찾기: 학번, 이름, 전화번호 뒷자리
export async function findStudents(query) {
  const q = String(query || '').trim().replace(/\s+/g, '');
  if (q.length < 2) return respond([], 0);
  const list = db.profiles
    .filter((p) => p.role === 'student')
    .filter((p) => p.student_no.includes(q) || p.name.includes(q) || p.phone.replace(/\D/g, '').slice(-4).includes(q))
    .slice(0, 8)
    .map((p) => ({ id: p.id, name: p.name, student_no: p.student_no, dept: p.dept, last4: p.phone.replace(/\D/g, '').slice(-4) }));
  return respond(list, 100);
}

// 학생회관에서 실물을 받으며 등록한다. 코드가 나오면 바로 판매 중(기증은 대여 가능).
export async function intakeCopy({ kind, sellerId, donorStudentNo, isbn, condition, price, donateIfUnsold, prefix, photoDataUrl }) {
  const tb = findTextbook(isbn);
  if (!tb) throw userError('교재를 다시 찾아 주세요');
  if (!['clean', 'some_notes', 'many_notes'].includes(condition)) throw userError('책 상태를 골라 주세요');
  let won = null;
  let codePrefix = 'D';
  if (kind === 'sale') {
    const seller = findProfile(sellerId);
    if (!seller || seller.role !== 'student') throw userError('판매 학생을 골라 주세요');
    won = Number(price);
    if (!Number.isInteger(won) || won < 100) throw userError('가격을 확인해 주세요');
    if (won > tb.list_price) throw userError('정가보다 비싸게 팔 수 없어요');
    if (!['M', 'G'].includes(prefix)) throw userError('코드 앞글자를 골라 주세요');
    codePrefix = prefix;
  } else if (kind === 'donated') {
    if (donorStudentNo && !/^\d{10}$/.test(donorStudentNo)) throw userError('기증자 학번 10자리를 확인해 주세요');
  } else {
    throw userError('판매인지 기증인지 골라 주세요');
  }
  const c = {
    id: `k${Date.now().toString(36)}`,
    code: nextCode(codePrefix), prev_code: null, relabel_done: true,
    isbn, kind, seller_id: kind === 'sale' ? sellerId : null,
    donor_student_no: kind === 'donated' ? donorStudentNo || null : null,
    location_id: 'l1', condition, price: won, photo_url: photoDataUrl || '',
    donate_if_unsold: kind === 'sale' && Boolean(donateIfUnsold),
    status: 'on_shelf', created_at: nowIso(), checked_in_at: nowIso(),
  };
  db.copies.push(c);
  logStaff(kind === 'sale' ? 'intake_sale' : 'intake_donation', c.id);
  saveDb();
  return respond({ code: c.code, title: `${tb.title} ${tb.edition}` }, 200);
}

// 대시보드 리포트 요약 (자세한 리포트·CSV는 7단계)
export async function getReportSummary() {
  sweepExpired();
  const intake = db.copies.filter((c) => c.checked_in_at); // 가짜 데이터는 한 학기분만 있다
  const sold = db.purchases.filter((p) => p.status === 'picked_up');
  const rented = db.rentals.filter((r) => ['active', 'returned', 'lost'].includes(r.status));
  const listPrice = (copyId) => findTextbook(byId(db.copies, copyId).isbn).list_price;
  const saved = sold.reduce((sum, p) => sum + listPrice(p.copy_id) - (byId(db.copies, p.copy_id).price || 0), 0)
    + rented.reduce((sum, r) => sum + listPrice(r.copy_id), 0);
  return respond({
    intake: intake.length,
    sold: sold.length,
    rented: rented.length,
    donated: db.copies.filter((c) => c.kind === 'donated').length,
    saved,
    depositHeld: db.rentals.filter((r) => r.deposit_status === 'paid').length * DEPOSIT_AMOUNT,
  });
}

export async function completePickup(purchaseId) {
  const p = byId(db.purchases, purchaseId);
  if (!p || p.status !== 'paid') throw userError('입금 확인이 끝난 구매만 수령 완료할 수 있어요');
  p.status = 'picked_up';
  p.picked_up_at = nowIso();
  const c = byId(db.copies, p.copy_id);
  c.status = 'sold';
  logStaff('purchase_picked_up', p.id);
  saveDb();
  return respond(p);
}

export async function staffConfirmPayment(purchaseId) {
  const p = byId(db.purchases, purchaseId);
  if (!p || !['holding', 'transfer_reported'].includes(p.status)) throw userError('입금 확인을 할 수 없는 상태예요');
  p.status = 'paid';
  p.paid_confirmed_at = nowIso();
  logStaff('purchase_paid_by_staff', p.id);
  saveDb();
  return respond(p);
}

export async function staffCancelPurchase(purchaseId) {
  const p = byId(db.purchases, purchaseId);
  if (!p || !['holding', 'transfer_reported'].includes(p.status)) throw userError('취소할 수 없는 상태예요');
  p.status = 'cancelled';
  const c = byId(db.copies, p.copy_id);
  if (c.status === 'on_hold') c.status = 'on_shelf';
  logStaff('purchase_cancelled_by_staff', p.id);
  saveDb();
  return respond(p);
}

function staffRental(rentalId, expected) {
  const r = byId(db.rentals, rentalId);
  if (!r || r.status !== expected) throw userError('처리할 수 없는 상태예요. 새로고침해 주세요');
  return r;
}

export async function confirmDeposit(rentalId) {
  const r = staffRental(rentalId, 'requested');
  r.status = 'ready';
  r.deposit_status = 'paid';
  logStaff('deposit_paid', r.id);
  saveDb();
  return respond(r);
}

export async function completeRentalPickup(rentalId) {
  const r = staffRental(rentalId, 'ready');
  r.status = 'active';
  r.picked_up_at = nowIso();
  byId(db.copies, r.copy_id).status = 'rented';
  logStaff('rental_picked_up', r.id);
  saveDb();
  return respond(r);
}

export async function confirmReturn(rentalId) {
  const r = staffRental(rentalId, 'active');
  r.status = 'returned';
  r.returned_at = nowIso();
  byId(db.copies, r.copy_id).status = 'on_shelf';
  logStaff('rental_returned', r.id);
  saveDb();
  return respond(r);
}

export async function refundDeposit(rentalId) {
  const r = staffRental(rentalId, 'returned');
  if (r.deposit_status !== 'paid') throw userError('돌려줄 보증금이 없어요');
  r.deposit_status = 'refunded';
  logStaff('deposit_refunded', r.id);
  saveDb();
  return respond(r);
}

export async function markRelabeled(copyId) {
  const c = byId(db.copies, copyId);
  if (!c) throw userError('책을 찾지 못했어요');
  c.relabel_done = true;
  logStaff('relabel_done', c.id);
  saveDb();
  return respond(c);
}

// ---------- 발표 시연 (DEMO_MODE) ----------

const ROLE_OF = Object.fromEntries(Object.entries(DEMO_ROLES).map(([role, id]) => [id, role]));

export async function switchDemoRole(role) {
  if (!DEMO_ROLES[role]) throw userError('알 수 없는 역할이에요');
  db.sessionUserId = DEMO_ROLES[role];
  db.pendingEmail = null;
  saveDb();
  return respond(role, 0);
}

// 시연 안내 패널이 쓰는 진행 상태
export async function getDemoState() {
  sweepExpired();
  const sellerId = DEMO_ROLES.seller;
  const buyerId = DEMO_ROLES.buyer;
  const sellerCopies = db.copies.filter((c) => c.seller_id === sellerId && c.status !== 'withdrawn');
  const checkedIn = sellerCopies.filter((c) => /^M-/.test(c.code || '') || /^M-/.test(c.prev_code || ''));
  const m001 = db.copies.find((c) => c.code === 'M-001' || c.prev_code === 'M-001');

  const purchase = db.purchases
    .filter((p) => p.buyer_id === buyerId && checkedIn.some((c) => c.id === p.copy_id) && !['expired', 'cancelled'].includes(p.status))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0] || null;

  const d001 = db.copies.find((c) => c.code === DEMO_RENTAL_CODE);
  const rental = d001 ? db.rentals
    .filter((r) => r.user_id === buyerId && r.copy_id === d001.id && r.status !== 'expired')
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0] || null : null;
  const tipLeft = Boolean(rental && db.tips.some((t) => t.user_id === buyerId && t.copy_id === d001.id && t.created_at >= rental.created_at));

  let rentalStage = 'request';
  if (rental) {
    rentalStage = {
      requested: 'deposit', ready: 'pickup', active: 'return',
    }[rental.status] || (rental.status === 'returned' ? (rental.deposit_status === 'paid' ? 'refund' : tipLeft ? 'done' : 'tip') : 'request');
  }

  const pStatus = purchase?.status || null;
  const savedCourses = db.my_courses.some((m) => m.user_id === buyerId);
  const steps = [
    checkedIn.length >= 2 && checkedIn.some((c) => c.donate_if_unsold || c.prev_code),
    savedCourses || Boolean(purchase),
    ['transfer_reported', 'paid', 'picked_up'].includes(pStatus),
    ['paid', 'picked_up'].includes(pStatus),
    pStatus === 'picked_up',
    rentalStage === 'done',
  ];
  const current = steps.indexOf(false);
  const nameOf = (id) => findProfile(id)?.name || '';
  return respond({
    role: ROLE_OF[db.sessionUserId] || 'other',
    currentName: sessionUser()?.name || null,
    roleNames: { buyer: nameOf(DEMO_ROLES.buyer), seller: nameOf(DEMO_ROLES.seller), admin: nameOf(DEMO_ROLES.admin) },
    today: todayIso(),
    inSaleWeek: Boolean(currentSaleWeek()),
    marketClosed: (db.demo?.closedMarkets || []).length > 0,
    steps,
    current: current === -1 ? steps.length : current,
    purchaseStatus: pStatus,
    rentalStage,
    m001Isbn: m001?.isbn || checkedIn[0]?.isbn || DEMO_SALE_ISBNS[0],
    d001Isbn: d001?.isbn || null,
    saleIsbns: DEMO_SALE_ISBNS,
  }, 0);
}

// 시간 빨리 감기 ① 선점 2시간 경과: 송금 전인 구매가 만료된다.
export async function demoExpireHolds() {
  const holding = db.purchases.filter((p) => p.status === 'holding');
  holding.forEach((p) => { p.hold_until = new Date(Date.now() - 60 * 1000).toISOString(); });
  saveDb();
  sweepExpired();
  return respond({ expired: holding.length }, 0);
}

// 시간 빨리 감기 ② 반납 D-1: 오늘을 반납 기한 하루 전으로 옮긴다.
export async function demoJumpToReturnDminus1() {
  const due = dueDateForSemester();
  const d = toDate(due);
  d.setDate(d.getDate() - 1);
  db.demo = { ...(db.demo || {}), today: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` };
  saveDb();
  const reminded = db.rentals.filter((r) => r.status === 'active' && r.due_on === due).length;
  return respond({ today: db.demo.today, reminded }, 0);
}

// 시간 빨리 감기 ③ 금요일 마감 처리: 안 팔린 책을 기증 전환하거나 찾아갈 책으로 바꾼다.
export async function demoCloseMarket() {
  const week = db.markets.find((m) => m.kind === 'sale_week' && m.semester === currentSemester());
  if (!week) throw userError('마감할 장터 주간이 없어요');
  const closed = db.demo?.closedMarkets || [];
  if (closed.includes(week.id)) throw userError('이미 마감 처리했어요');
  const converted = [];
  let pickupBack = 0;
  for (const c of db.copies) {
    if (c.kind !== 'sale' || c.status !== 'on_shelf') continue;
    if (c.donate_if_unsold) {
      const prev = c.code;
      c.prev_code = prev;
      c.code = nextCode('D');
      c.kind = 'donated';
      c.price = null;
      c.relabel_done = false;
      converted.push({ prev, code: c.code });
    } else {
      pickupBack += 1;
    }
  }
  db.demo = { ...(db.demo || {}), closedMarkets: [...closed, week.id] };
  if (todayIso() < week.ends_on) db.demo.today = week.ends_on;
  logStaff('market_close', week.id);
  saveDb();
  return respond({ converted, pickupBack }, 0);
}

// 시간 빨리 감기 되돌리기: 장터 주간 3일차로 돌아간다. 이미 바뀐 거래·기증 전환은 그대로 둔다.
export async function demoResetClock() {
  db.demo = { today: null, closedMarkets: [] };
  saveDb();
  return respond({ today: todayIso() }, 0);
}
