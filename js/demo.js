// 발표 시연 도구: 위쪽 데모 바.
// config.js의 DEMO_MODE가 true일 때만 보인다.

import { DEMO_MODE } from './config.js';
import {
  getDemoState, switchDemoRole, resetMockData, signOut, demoExpireHolds, demoJumpToReturnDminus1, demoCloseMarket, demoResetClock,
  DATA_CHANGE_EVENT,
} from './api.js';
import { esc, formatDate, openSheet, confirmSheet, flashToast, showToast, showError } from './ui.js';

const IN_ADMIN = location.pathname.includes('/admin/');
const BASE = IN_ADMIN ? '../' : '';
// 학생 계정은 하나로 사고팔기를 다 한다. 시연에서는 서로 다른 학생 두 명과 운영자를 오간다.
const ROLES = [
  { key: 'buyer', label: '정하늘' },
  { key: 'seller', label: '김서연' },
  { key: 'admin', label: '운영자' },
];
const nameOf = (key) => (key === 'admin' ? '운영자' : state?.roleNames?.[key] || ROLES.find((r) => r.key === key).label);
const asWho = (key) => (key === 'admin' ? '운영자' : `${nameOf(key)} 학생`);

let bar = null;
let state = null;

if (DEMO_MODE) {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}

function init() {
  document.body.classList.add('has-demo');
  bar = document.createElement('div');
  bar.className = 'demo-bar';
  bar.setAttribute('role', 'region');
  bar.setAttribute('aria-label', '시연 도구');
  document.body.prepend(bar);

  let timer = null;
  window.addEventListener(DATA_CHANGE_EVENT, () => {
    clearTimeout(timer);
    timer = setTimeout(refresh, 80);
  });
  refresh();
}

async function refresh() {
  try {
    state = await getDemoState();
    renderBar();
  } catch (err) {
    showError(err, '시연 도구를 불러오지 못했어요');
  }
}

// ---------- 데모 바 ----------

function renderBar() {
  bar.innerHTML = `
    <div class="demo-bar-inner">
      <span class="demo-tag">데모</span>
      <div class="demo-roles" role="group" aria-label="누구로 볼지 고르기">
        ${ROLES.map((r) => `<button type="button" data-role="${r.key}" class="${state.role === r.key ? 'on' : ''}"
          aria-pressed="${state.role === r.key}" aria-label="${esc(asWho(r.key))}${r.key === 'admin' ? '로' : '으로'} 보기">${esc(nameOf(r.key))}</button>`).join('')}
        <button type="button" data-signup class="${state.role === 'other' ? 'on' : ''}" aria-pressed="${state.role === 'other'}"
          aria-label="${state.role === 'other' && state.currentName ? `지금 ${esc(state.currentName)} 학생. ` : ''}새 학생으로 가입해 보기"
          title="새 학생으로 가입해 보기"><i class="ti ti-user-plus" aria-hidden="true"></i></button>
      </div>
      <span class="demo-today ${state.inSaleWeek ? '' : 'off'}" title="${state.inSaleWeek ? '장터 주간' : '장터 주간 아님'}">${shortDate(state.today)}</span>
      <button type="button" class="demo-btn" data-time aria-label="시간 빨리 감기"><i class="ti ti-player-track-next" aria-hidden="true"></i>시간</button>
      <button type="button" class="demo-btn" data-reset aria-label="시연 초기화"><i class="ti ti-refresh" aria-hidden="true"></i>초기화</button>
    </div>`;
  bar.querySelectorAll('[data-role]').forEach((b) => b.addEventListener('click', () => changeRole(b.dataset.role)));
  bar.querySelector('[data-signup]').addEventListener('click', startSignup);
  bar.querySelector('[data-time]').addEventListener('click', openTimeMenu);
  bar.querySelector('[data-reset]').addEventListener('click', resetDemo);
}

async function changeRole(role, href = null) {
  try {
    await switchDemoRole(role);
    flashToast(`${asWho(role)}${role === 'admin' ? '로' : '으로'} 바꿨어요`);
    if (href) location.href = BASE + href;
    else if (role === 'admin' && !IN_ADMIN) location.href = `${BASE}admin/index.html`;
    else if (role !== 'admin' && (IN_ADMIN || location.pathname.endsWith('/my.html'))) {
      location.href = `${BASE}my.html?tab=${role === 'buyer' ? 'buy' : 'sell'}`;
    }
    else location.reload();
  } catch (err) {
    showError(err);
  }
}

// 로그아웃하고 가입 화면으로 간다. 로그인 화면이 예시 메일과 프로필을 채워 준다.
async function startSignup() {
  try {
    await signOut();
    flashToast('로그아웃했어요. 새 학생으로 가입해 보세요');
    location.href = `${BASE}login.html?signup=1`;
  } catch (err) {
    showError(err);
  }
}

function shortDate(iso) {
  const [, m, d] = iso.split('-').map(Number);
  return `${m}/${d}`;
}

function openTimeMenu() {
  const items = [
    { key: 'hold', icon: 'ti-hourglass-empty', title: '선점 2시간 경과', desc: '송금했어요를 누르지 않은 구매가 만료되고 판매자 번호가 숨겨져요' },
    { key: 'dminus1', icon: 'ti-calendar-due', title: '반납 D-1', desc: '오늘을 반납 기한 하루 전으로 옮기고 반납 알림을 보낸 것으로 쳐요' },
    { key: 'close', icon: 'ti-building-store', title: '금요일 마감 처리', desc: "안 팔린 책 중 '안 팔리면 기증'은 D 코드로 바뀌고, 나머지는 찾아갈 책이 돼요", disabled: state.marketClosed },
    { key: 'back', icon: 'ti-rewind-backward-10', title: '장터 주간으로 되돌리기', desc: '날짜를 장터 3일차로 되돌려요. 무료 대여 신청이 다시 열려요. 거래 기록은 그대로예요', disabled: state.inSaleWeek },
  ];
  openSheet({
    title: '시간 빨리 감기',
    html: `<div class="meta ${state.inSaleWeek ? '' : 'orange'}">지금 시연 날짜 ${formatDate(state.today)} · ${state.inSaleWeek ? '장터 주간이에요' : '장터 주간이 아니라서 무료 대여 신청이 막혀 있어요'}</div>
      <div class="mt16">${items.map((it) => `
        <button type="button" class="card demo-time-item" data-key="${it.key}" ${it.disabled ? 'disabled' : ''}>
          <div class="flex"><i class="ti ${it.icon}" aria-hidden="true"></i>
            <div><div class="t1">${it.title}${it.disabled ? ' · 처리함' : ''}</div><div class="t2">${it.desc}</div></div></div>
        </button>`).join('')}</div>`,
    onOpen(body, close) {
      body.querySelectorAll('[data-key]').forEach((b) => b.addEventListener('click', async () => {
        b.disabled = true;
        try {
          await runTime(b.dataset.key);
          close();
        } catch (err) {
          b.disabled = false;
          showError(err);
        }
      }));
    },
  });
}

async function runTime(key) {
  if (key === 'hold') {
    const { expired } = await demoExpireHolds();
    if (!expired) {
      showToast('송금 전인 선점이 없어요');
      return;
    }
    flashToast(`선점 ${expired}건이 만료됐어요`);
  }
  if (key === 'dminus1') {
    const { today, reminded } = await demoJumpToReturnDminus1();
    flashToast(`오늘을 ${formatDate(today)}로 옮겼어요. 반납 D-1 알림 ${reminded}건을 보냈어요`);
  }
  if (key === 'back') {
    const { today } = await demoResetClock();
    flashToast(`오늘을 ${formatDate(today)}로 되돌렸어요. 장터 주간이에요`);
  }
  if (key === 'close') {
    const { converted, pickupBack } = await demoCloseMarket();
    const conv = converted.length ? `기증 전환 ${converted.map((c) => `${c.prev}→${c.code}`).join(', ')}` : '기증 전환 0권';
    flashToast(`장터를 마감했어요. ${conv}, 찾아갈 책 ${pickupBack}권`);
  }
  location.reload();
}

async function resetDemo() {
  const ok = await confirmSheet({
    title: '시연을 처음부터 할까요?',
    message: '이 브라우저에 저장된 가짜 데이터가 모두 처음 상태로 돌아가요. 운영자 화면에서 시작해요.',
    okText: '시연 초기화',
  });
  if (!ok) return;
  await resetMockData();
  flashToast('시연 데이터를 처음으로 돌렸어요');
  location.href = `${BASE}admin/index.html`;
}
