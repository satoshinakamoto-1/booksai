// 발표 시연 도구: 위쪽 데모 바와 오른쪽 아래 시연 안내 패널.
// config.js의 DEMO_MODE가 true일 때만 보인다.

import { DEMO_MODE } from './config.js';
import {
  getDemoState, switchDemoRole, resetMockData, demoExpireHolds, demoJumpToReturnDminus1, demoCloseMarket,
  DATA_CHANGE_EVENT,
} from './api.js';
import { esc, formatDate, openSheet, confirmSheet, flashToast, showToast, showError } from './ui.js';

const IN_ADMIN = location.pathname.includes('/admin/');
const BASE = IN_ADMIN ? '../' : '';
const GUIDE_KEY = 'booksai-demo-guide';
const ROLES = [
  { key: 'buyer', label: '구매자' },
  { key: 'seller', label: '판매자' },
  { key: 'admin', label: '운영자' },
];
const RENTAL_CHAIN = [
  ['request', '신청'], ['deposit', '보증금'], ['pickup', '수령'], ['return', '반납'], ['refund', '환불'], ['tip', '팁'],
];

let bar = null;
let guide = null;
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

  guide = document.createElement('aside');
  guide.className = 'demo-guide';
  guide.setAttribute('aria-label', '시연 안내');
  document.body.append(guide);

  let timer = null;
  window.addEventListener(DATA_CHANGE_EVENT, () => {
    clearTimeout(timer);
    timer = setTimeout(refresh, 80);
  });
  window.addEventListener('resize', placeGuide);
  const cta = document.getElementById('cta');
  if (cta) new MutationObserver(placeGuide).observe(cta, { attributes: true, attributeFilter: ['hidden'] });
  refresh();
}

async function refresh() {
  try {
    state = await getDemoState();
    renderBar();
    renderGuide();
  } catch (err) {
    showError(err, '시연 도구를 불러오지 못했어요');
  }
}

// ---------- 데모 바 ----------

function renderBar() {
  bar.innerHTML = `
    <div class="demo-bar-inner">
      <span class="demo-tag">데모</span>
      <div class="demo-roles" role="group" aria-label="역할 전환">
        ${ROLES.map((r) => `<button type="button" data-role="${r.key}" class="${state.role === r.key ? 'on' : ''}"
          aria-pressed="${state.role === r.key}" aria-label="${r.label} ${esc(state.roleNames[r.key])}">${r.label}</button>`).join('')}
      </div>
      <span class="demo-today">${formatDate(state.today)}</span>
      <button type="button" class="demo-btn" data-time aria-label="시간 빨리 감기"><i class="ti ti-player-track-next" aria-hidden="true"></i>시간</button>
      <button type="button" class="demo-btn" data-reset aria-label="시연 초기화"><i class="ti ti-refresh" aria-hidden="true"></i>초기화</button>
    </div>`;
  bar.querySelectorAll('[data-role]').forEach((b) => b.addEventListener('click', () => changeRole(b.dataset.role)));
  bar.querySelector('[data-time]').addEventListener('click', openTimeMenu);
  bar.querySelector('[data-reset]').addEventListener('click', resetDemo);
}

async function changeRole(role, href = null) {
  const label = ROLES.find((r) => r.key === role).label;
  try {
    await switchDemoRole(role);
    flashToast(`${label}(${state.roleNames[role]})로 바꿨어요`);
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

function openTimeMenu() {
  const items = [
    { key: 'hold', icon: 'ti-hourglass-empty', title: '선점 2시간 경과', desc: '송금했어요를 누르지 않은 구매가 만료되고 판매자 번호가 숨겨져요' },
    { key: 'dminus1', icon: 'ti-calendar-due', title: '반납 D-1', desc: '오늘을 반납 기한 하루 전으로 옮기고 반납 알림을 보낸 것으로 쳐요' },
    { key: 'close', icon: 'ti-building-store', title: '금요일 마감 처리', desc: "안 팔린 책 중 '안 팔리면 기증'은 D 코드로 바뀌고, 나머지는 찾아갈 책이 돼요", disabled: state.marketClosed },
  ];
  openSheet({
    title: '시간 빨리 감기',
    html: `<p class="sub">시연을 위해 시간을 앞으로 옮겨요. 시연 초기화로 되돌릴 수 있어요</p>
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
    message: '이 브라우저에 저장된 가짜 데이터가 모두 처음 상태로 돌아가요. 판매자 화면에서 시작해요.',
    okText: '시연 초기화',
  });
  if (!ok) return;
  await resetMockData();
  localStorage.removeItem(GUIDE_KEY);
  flashToast('시연 데이터를 처음으로 돌렸어요');
  location.href = `${BASE}sell.html`;
}

// ---------- 시연 안내 ----------

function buildSteps(s) {
  const holding = s.purchaseStatus === 'holding';
  const stage = s.rentalStage === 'done' ? 'tip' : s.rentalStage;
  const step6 = {
    request: { who: 'buyer', href: s.d001Isbn ? `book.html?isbn=${s.d001Isbn}` : 'search.html', text: '구매자가 교재 상세에서 D-001을 고르고 무료 대여 신청을 눌러요' },
    deposit: { who: 'admin', href: 'admin/index.html', text: '운영자가 D-001의 보증금 입금 확인을 눌러요' },
    pickup: { who: 'admin', href: 'admin/index.html', text: '운영자가 D-001 수령 완료를 눌러요' },
    return: { who: 'admin', href: 'admin/index.html', text: "운영자가 반납 확인을 눌러요. 먼저 '시간 → 반납 D-1'로 구매자 화면의 기한을 보여 줘도 좋아요" },
    refund: { who: 'admin', href: 'admin/index.html', text: '운영자가 보증금 환불 완료를 눌러요' },
    tip: { who: 'buyer', href: 'my.html?tab=rent', text: '구매자가 내 거래 > 빌린 책에서 팁 남기기를 눌러요' },
  }[stage];

  return [
    { who: 'seller', title: '교재 2권 판매 등록', href: 'sell.html',
      text: "판매 등록 화면의 예시 ISBN과 데모 사진을 써요. 1권은 '안 팔리면 기증'을 켜 주세요" },
    { who: 'admin', title: '입고 확인 → M-001, M-002 발급', href: 'admin/index.html',
      text: '대시보드 처리할 일에서 입고 확인을 두 번 눌러요. 코드 앞글자는 M이 미리 골라져 있어요' },
    { who: 'buyer', title: 'M-001 구매하기 → 송금했어요', href: holding ? 'my.html?tab=buy' : `book.html?isbn=${s.m001Isbn}`,
      text: holding
        ? "내 거래에서 판매자 번호를 보여 주고 '송금했어요'를 눌러요"
        : 'M-001을 고르고 구매하기를 눌러요. 홈의 시간표로 찾기를 먼저 보여 줘도 좋아요' },
    { who: 'seller', title: "입금 확인 → 구매자 화면 '수령 가능'", href: 'my.html?tab=sell',
      text: "팔 책에서 입금 확인을 누른 뒤, 구매자로 바꿔 '수령 가능'과 크게 보기를 보여 줘요" },
    { who: 'admin', title: '수령 완료 → 대시보드 숫자 변화', href: 'admin/index.html',
      text: '수령 완료를 누르면 수령 가능 숫자가 줄고 수령 완료 숫자가 늘어요' },
    { who: step6.who, title: 'D-001 대여 → 반납 → 팁 남기기', href: step6.href, text: step6.text, chain: true },
  ];
}

function renderGuide() {
  // 처음에는 넓은 화면에서 펼치고, 휴대폰에서는 접어 둔다.
  const saved = localStorage.getItem(GUIDE_KEY);
  const open = saved ? saved === 'open' : window.innerWidth >= 768;
  const steps = buildSteps(state);
  const doneCount = state.steps.filter(Boolean).length;
  const allDone = state.current >= steps.length;
  const roleLabel = (k) => ROLES.find((r) => r.key === k).label;

  guide.classList.toggle('open', open);
  guide.innerHTML = `
    <button type="button" class="demo-guide-toggle" aria-expanded="${open}">
      <i class="ti ti-presentation" aria-hidden="true"></i>시연 안내 <b>${doneCount}/6</b>
      <i class="ti ${open ? 'ti-chevron-down' : 'ti-chevron-up'}" aria-hidden="true"></i>
    </button>
    ${open ? `<div class="demo-guide-body">
      <ol class="demo-steps">
        ${steps.map((st, i) => {
          const done = state.steps[i];
          const now = i === state.current;
          return `<li class="${done ? 'done' : ''} ${now ? 'now' : ''}" ${now ? 'aria-current="step"' : ''}>
            <span class="demo-num">${done ? '<i class="ti ti-check" aria-hidden="true"></i>' : i + 1}</span>
            <div class="demo-step-main">
              <div class="demo-step-title">${esc(st.title)}</div>
              ${now ? `
                ${st.chain ? `<div class="demo-chain">${RENTAL_CHAIN.map(([k, l]) => {
                  const idx = RENTAL_CHAIN.findIndex(([x]) => x === state.rentalStage);
                  const my = RENTAL_CHAIN.findIndex(([x]) => x === k);
                  return `<span class="${my < idx ? 'done' : my === idx ? 'now' : ''}">${l}</span>`;
                }).join('')}</div>` : ''}
                <div class="demo-step-text"><b>${roleLabel(st.who)}</b> · ${esc(st.text)}</div>
                ${st.chain && state.rentalStage === 'request' && !state.inSaleWeek
                  ? '<div class="demo-step-warn">장터 주간이 아니면 대여 신청이 막혀요. 시연 초기화 뒤 다시 해 주세요</div>' : ''}
                ${state.role === st.who && isHere(st.href) ? '' : `<button type="button" class="btn btn-sm demo-go" data-go="${i}">${state.role === st.who ? '이 화면으로 가기' : `${roleLabel(st.who)}로 바꿔서 가기`}</button>`}
              ` : ''}
            </div>
          </li>`;
        }).join('')}
      </ol>
      ${allDone ? '<p class="demo-done"><i class="ti ti-confetti" aria-hidden="true"></i>시연을 모두 마쳤어요</p>' : ''}
      <p class="demo-note">${state.marketClosed
        ? '금요일 마감을 처리했어요. 운영자 확인 필요와 판매자의 팔 책에서 결과를 볼 수 있어요'
        : "끝난 뒤 '시간 → 금요일 마감 처리'로 안 팔린 M-002가 기증 책으로 바뀌는 것도 보여 줄 수 있어요"}</p>
    </div>` : ''}`;

  guide.querySelector('.demo-guide-toggle').addEventListener('click', () => {
    localStorage.setItem(GUIDE_KEY, open ? 'closed' : 'open');
    renderGuide();
  });
  const go = guide.querySelector('[data-go]');
  if (go) {
    go.addEventListener('click', () => {
      const st = steps[Number(go.dataset.go)];
      if (state.role === st.who) location.href = BASE + st.href;
      else changeRole(st.who, st.href);
    });
  }
  placeGuide();
}

// 지금 보고 있는 화면이 그 단계의 화면인지
function isHere(href) {
  const target = new URL(BASE + href, location.href);
  return target.pathname.replace(/index\.html$/, '') === location.pathname.replace(/index\.html$/, '')
    && target.search === location.search;
}

// 하단 탭과 아래 고정 버튼을 가리지 않게 높이를 맞춘다.
function placeGuide() {
  if (!guide) return;
  let bottom = 12;
  const tab = document.getElementById('tabbar');
  if (tab) {
    const r = tab.getBoundingClientRect();
    if (r.height && r.top > window.innerHeight / 2) bottom += window.innerHeight - r.top;
  }
  const cta = document.getElementById('cta');
  if (cta && !cta.hidden) bottom += cta.getBoundingClientRect().height - 4;
  guide.style.bottom = `${Math.round(bottom)}px`;
}
