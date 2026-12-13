import {
  getCurrentUser, getMyPurchases, getMySales, getMyRentals, reportTransfer, cancelPurchase,
  confirmPayment, withdrawCopy, cancelRental, addTip, signOut, resetMockData,
} from '../api.js';
import {
  renderTabBar, esc, formatWon, formatDate, formatAgo, formatRemaining, maskName, chip, textbookName,
  CONDITION_LABEL, PURCHASE_STATUS_LABEL, RENTAL_STATUS_LABEL, DEPOSIT_LABEL,
  showError, showToast, openSheet, openBigView, confirmSheet, daysUntil, LOADING_HTML, emptyHtml,
} from '../ui.js';
import { DEMO_MODE, DEPOSIT_ACCOUNT_TEXT, DEPOSIT_AMOUNT, RENTAL_REQUEST_HOURS, MAX_RENTALS, TIP_MAX } from '../config.js';

renderTabBar('my');

const HOUR = 60 * 60 * 1000;
const panel = document.getElementById('panel');
const tabsEl = document.getElementById('tabs');
let current = ['buy', 'sell', 'rent'].includes(new URLSearchParams(location.search).get('tab'))
  ? new URLSearchParams(location.search).get('tab') : 'buy';
let user = null;
let timerId = null;

init();

async function init() {
  panel.innerHTML = LOADING_HTML;
  try {
    user = await getCurrentUser();
  } catch (err) {
    showError(err);
  }
  if (!user) {
    panel.innerHTML = emptyHtml('ti-receipt', '로그인하고 내 거래를 확인하세요',
      '<a class="btn btn-soft" href="login.html?next=my.html">로그인하기</a>');
    document.getElementById('footer').hidden = false;
    document.getElementById('logout').hidden = true;
    return;
  }
  tabsEl.hidden = false;
  document.getElementById('footer').hidden = false;
  tabsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tab]');
    if (!btn) return;
    current = btn.dataset.tab;
    const url = new URL(location.href);
    url.searchParams.set('tab', current);
    history.replaceState(null, '', url);
    load();
  });
  load();
}

// 데모 모드에서는 위쪽 데모 바의 "초기화"를 쓴다.
if (DEMO_MODE) document.getElementById('reset').hidden = true;

document.getElementById('logout').addEventListener('click', async () => {
  await signOut();
  location.href = 'index.html';
});
document.getElementById('reset').addEventListener('click', async () => {
  if (!(await confirmSheet({ title: '시연 데이터를 처음으로 돌릴까요?', message: '이 브라우저 탭에서 바꾼 가짜 데이터가 모두 처음 상태로 돌아가요.', okText: '처음으로' }))) return;
  await resetMockData();
  location.reload();
});

function setTabs() {
  tabsEl.querySelectorAll('[data-tab]').forEach((b) => {
    const on = b.dataset.tab === current;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', String(on));
  });
}

async function load() {
  setTabs();
  clearInterval(timerId);
  panel.innerHTML = LOADING_HTML;
  try {
    if (current === 'buy') renderBuy(await getMyPurchases());
    if (current === 'sell') renderSell(await getMySales());
    if (current === 'rent') renderRent(await getMyRentals());
  } catch (err) {
    panel.innerHTML = '';
    showError(err, '내 거래를 불러오지 못했어요');
  }
}

// 남은 시간 표시를 30초마다 고친다. 시간이 다 되면 다시 불러온다.
function startTimers() {
  const tick = () => {
    let expired = false;
    panel.querySelectorAll('[data-until]').forEach((el) => {
      const left = new Date(el.dataset.until).getTime() - Date.now();
      if (left <= 0) expired = true;
      el.querySelector('span').textContent = formatRemaining(left);
    });
    if (expired) load();
  };
  tick();
  timerId = setInterval(tick, 30000);
}

const codeTitle = (copy, tb) => `${copy.code || '코드 받기 전'} · ${textbookName(tb)}`;

// ---------- 살 책 ----------

function renderBuy(list) {
  const active = list.filter((p) => ['holding', 'transfer_reported', 'paid'].includes(p.status));
  const past = list.filter((p) => !active.includes(p));
  if (!list.length) {
    panel.innerHTML = emptyHtml('ti-shopping-bag', '아직 산 책이 없어요', '<a class="btn btn-soft" href="search.html">교재 찾아보기</a>');
    return;
  }
  panel.innerHTML = `
    ${active.map(buyCard).join('')}
    ${past.length ? `<h2>지난 거래</h2>${past.map((p) => `
      <div class="row"><div><div class="t1 ellipsis">${esc(codeTitle(p.copy, p.textbook))}</div><div class="t2">${formatWon(p.copy.price)}</div></div>
      ${chip(PURCHASE_STATUS_LABEL[p.status], p.status === 'picked_up' ? 'green' : 'gray')}</div>`).join('')}` : ''}
  `;
  bindActions();
  startTimers();
}

function buyCard(p) {
  const seller = `<div class="phonebox">판매자 ${esc(maskName(p.seller.name))} · <a href="tel:${esc(p.seller.phone)}">${esc(p.seller.phone)}</a>`;
  if (p.status === 'paid') {
    return `<div class="big green">
      <div class="t2 head m0">${esc(codeTitle(p.copy, p.textbook))} · ${formatWon(p.copy.price)}</div>
      <div class="big-status">수령 가능</div>
      <div class="t2">학생회관에서 이 화면을 보여 주세요</div>
      <div class="btn-row"><button type="button" class="btn btn-green btn-sm" data-big="${esc(p.id)}" data-kind="buy"><i class="ti ti-maximize"></i>크게 보기</button></div>
    </div>`;
  }
  const reported = p.status === 'transfer_reported';
  const stepText = reported
    ? '구매하기 → 송금 → <b class="strong">판매자 입금 확인 대기</b>'
    : '구매하기 → <b class="strong">송금</b> → 판매자 입금 확인';
  return `<div class="big">
    <div class="t2 m0">${esc(codeTitle(p.copy, p.textbook))} · ${formatWon(p.copy.price)}</div>
    <div class="steps"><span class="on"></span><span class="${reported ? 'on' : ''}"></span><span></span></div>
    <div class="t2 m0">${stepText}</div>
    ${seller}<br><span class="muted">${reported
      ? '송금했다고 알렸어요. 판매자가 확인하면 수령 가능으로 바뀌어요'
      : '계좌번호는 판매자에게 문자로 물어보고, 송금한 뒤 아래 버튼을 눌러 주세요'}</span></div>
    ${reported
      ? `<div class="t2">송금 알림 · ${formatAgo(p.transfer_reported_at)}</div>`
      : `<div class="timer" data-until="${esc(p.hold_until)}"><i class="ti ti-clock"></i>선점 <span></span> 남음</div>
         <div class="btn-row">
           <button type="button" class="btn btn-sm btn-secondary" data-cancel-purchase="${esc(p.id)}">구매 취소</button>
           <button type="button" class="btn btn-sm" data-report="${esc(p.id)}">송금했어요</button>
         </div>`}
  </div>`;
}

// ---------- 팔 책 ----------

function sellGroup(item) {
  const { copy, purchase } = item;
  if (copy.kind === 'donated') return 'donated';
  if (copy.status === 'registered') return 'registered';
  if (item.needsPickupBack) return 'pickupBack';
  if (copy.status === 'on_shelf') return 'onShelf';
  if (copy.status === 'on_hold' && purchase) {
    if (purchase.status === 'paid') return 'waitingPickup';
    return 'inProgress';
  }
  if (copy.status === 'sold') return 'sold';
  return 'other';
}

const SELL_GROUPS = [
  ['inProgress', '입금 확인 대기'],
  ['registered', '입고 대기'],
  ['onShelf', '판매 중'],
  ['waitingPickup', '구매자 수령 대기'],
  ['pickupBack', '찾아갈 책'],
  ['sold', '판매 완료'],
  ['donated', '기증으로 바뀐 책'],
  ['other', '기타'],
];

function renderSell(list) {
  if (!list.length) {
    panel.innerHTML = emptyHtml('ti-tag', '아직 판매 등록한 책이 없어요', '<a class="btn btn-soft" href="sell.html">책 팔기</a>');
    return;
  }
  const groups = {};
  list.forEach((it) => { (groups[sellGroup(it)] ||= []).push(it); });
  panel.innerHTML = SELL_GROUPS.filter(([k]) => groups[k]).map(([k, label]) => `
    <h2>${label} <span class="muted">${groups[k].length}</span></h2>
    ${k === 'registered' ? '<p class="t2 m0">월~목 중 학생회관 1층에 맡겨 주세요. 맡기면 판매 중으로 바뀌어요</p>' : ''}
    ${k === 'pickupBack' ? '<div class="meta orange">금요일 오후에 학생회관에서 찾아가 주세요. 다음 주 금요일까지 안 찾아가면 기증으로 바뀌어요</div>' : ''}
    ${groups[k].map((it) => sellRow(it, k)).join('')}
  `).join('');
  bindActions();
}

function sellRow(item, group) {
  const { copy, textbook, purchase } = item;
  const sub = copy.kind === 'donated'
    ? `${copy.prev_code ? `이전 코드 ${copy.prev_code} · ` : ''}무료 대여 책이 됐어요. 고마워요`
    : `${formatWon(copy.price)} · ${CONDITION_LABEL[copy.condition]}${copy.donate_if_unsold ? ' · 안 팔리면 기증' : ''}`;
  if (group === 'inProgress') {
    const reported = purchase.status === 'transfer_reported';
    return `<div class="big">
      <div class="t2 m0">${esc(codeTitle(copy, textbook))} · ${formatWon(copy.price)}</div>
      <div class="big-status" style="font-size:18px">${reported ? '구매자가 송금했다고 알렸어요' : '구매자가 송금하는 중이에요'}</div>
      <div class="t2">구매자 ${esc(maskName(purchase.buyerName))} · 통장에 돈이 들어온 것을 확인하고 눌러 주세요</div>
      <div class="btn-row"><button type="button" class="btn btn-sm" data-confirm-pay="${esc(purchase.id)}">입금 확인</button></div>
    </div>`;
  }
  const chips = {
    registered: chip('입고 대기', 'orange'),
    onShelf: chip('판매 중', 'blue'),
    waitingPickup: chip('입금 확인됨', 'green'),
    pickupBack: chip('찾아갈 책', 'orange'),
    sold: chip('판매 완료', 'green'),
    donated: chip('기증 전환', 'green'),
    other: chip('정리됨', 'gray'),
  };
  const canWithdraw = group === 'registered' || group === 'onShelf';
  return `<div class="row">
    <div><div class="t1 ellipsis">${esc(codeTitle(copy, textbook))}</div><div class="t2">${esc(sub)}</div>
      ${canWithdraw ? `<button type="button" class="btn-text" data-withdraw="${esc(copy.id)}">판매 취소</button>` : ''}</div>
    ${chips[group]}
  </div>`;
}

// ---------- 빌린 책 ----------

function renderRent({ rentals, rentBlocked, inSaleWeek, today }) {
  const notice = rentBlocked
    ? '<div class="meta orange">반납하지 않은 책이 있어서 무료 대여를 쓸 수 없어요. 구매와 판매는 할 수 있어요</div>'
    : '';
  const rules = `<p class="t2 mt24">무료 대여는 한 학기 ${MAX_RENTALS}권까지, 같은 교재는 1권만 빌릴 수 있어요.${inSaleWeek ? '' : ' 신청은 장터 주간에만 돼요.'}</p>`;
  if (!rentals.length) {
    panel.innerHTML = notice + emptyHtml('ti-book', '아직 빌린 책이 없어요', '<a class="btn btn-soft" href="search.html">무료 대여 책 찾기</a>') + rules;
    return;
  }
  const active = rentals.filter((r) => ['requested', 'ready', 'active'].includes(r.status));
  const past = rentals.filter((r) => !active.includes(r));
  panel.innerHTML = `${notice}
    ${active.map((r) => rentCard(r, today)).join('')}
    ${past.length ? `<h2>지난 대여</h2>${past.map((r) => `
      <div class="row">
        <div><div class="t1 ellipsis">${esc(codeTitle(r.copy, r.textbook))}</div>
          <div class="t2">${RENTAL_STATUS_LABEL[r.status]} · ${DEPOSIT_LABEL[r.deposit_status]}</div>
          ${r.status === 'returned' && !r.hasTip ? `<button type="button" class="btn-text blue" data-tip="${esc(r.id)}"><i class="ti ti-pencil"></i>팁 남기기</button>` : ''}</div>
        ${chip(r.deposit_status === 'refunded' ? '환불 완료' : RENTAL_STATUS_LABEL[r.status], r.status === 'returned' ? 'green' : 'gray')}
      </div>`).join('')}` : ''}
    ${rules}`;
  bindActions();
  startTimers();
}

function rentCard(r, today) {
  const title = `${esc(codeTitle(r.copy, r.textbook))} · 무료 대여`;
  if (r.status === 'ready') {
    return `<div class="big green">
      <div class="t2 head m0">${title}</div>
      <div class="big-status">수령 가능</div>
      <div class="t2">학생회관에서 이 화면을 보여 주세요</div>
      <div class="btn-row"><button type="button" class="btn btn-green btn-sm" data-big="${esc(r.id)}" data-kind="rent"><i class="ti ti-maximize"></i>크게 보기</button></div>
    </div>`;
  }
  if (r.status === 'requested') {
    const until = new Date(new Date(r.created_at).getTime() + RENTAL_REQUEST_HOURS * HOUR).toISOString();
    return `<div class="big">
      <div class="t2 m0">${title}</div>
      <div class="big-status" style="font-size:18px">보증금 ${formatWon(DEPOSIT_AMOUNT)}을 보내 주세요</div>
      <div class="phonebox">${esc(DEPOSIT_ACCOUNT_TEXT)}<br><span class="muted">운영자가 입금을 확인하면 수령 가능으로 바뀌어요. 반납하면 돌려드려요</span></div>
      <div class="timer" data-until="${esc(until)}"><i class="ti ti-clock"></i>송금 기한 <span></span> 남음</div>
      <div class="btn-row"><button type="button" class="btn btn-sm btn-secondary" data-cancel-rental="${esc(r.id)}">신청 취소</button></div>
    </div>`;
  }
  const left = daysUntil(today, r.due_on);
  return `<div class="big">
    <div class="card-head"><div class="t2 m0">${title}</div>${chip(DEPOSIT_LABEL[r.deposit_status], 'green')}</div>
    <div class="t2 mt12">반납 기한</div>
    <div class="dday">${left >= 0 ? `D-${left}` : `${-left}일 지남`}</div>
    <div class="t2">${formatDate(r.due_on)}까지 학생회관 1층에 반납해 주세요</div>
  </div>`;
}

// ---------- 버튼 ----------

function bindActions() {
  panel.querySelectorAll('[data-report]').forEach((b) => b.addEventListener('click', () => act(b, async () => {
    const ok = await confirmSheet({ title: '판매자에게 송금했나요?', message: '누르면 선점 시간이 멈추고, 판매자가 입금을 확인할 때까지 기다려요.', okText: '송금했어요' });
    if (!ok) return false;
    await reportTransfer(b.dataset.report);
    showToast('송금했다고 알렸어요', 'success');
  })));
  panel.querySelectorAll('[data-cancel-purchase]').forEach((b) => b.addEventListener('click', () => act(b, async () => {
    const ok = await confirmSheet({ title: '구매를 취소할까요?', message: '책이 다시 판매 중으로 바뀌고 판매자 번호가 숨겨져요.', okText: '구매 취소', cancelText: '계속 살게요' });
    if (!ok) return false;
    await cancelPurchase(b.dataset.cancelPurchase);
    showToast('구매를 취소했어요');
  })));
  panel.querySelectorAll('[data-confirm-pay]').forEach((b) => b.addEventListener('click', () => act(b, async () => {
    const ok = await confirmSheet({ title: '입금을 확인했나요?', message: '통장에 판매 대금이 들어온 것을 확인한 뒤 눌러 주세요. 구매자 화면이 수령 가능으로 바뀌어요.', okText: '입금 확인' });
    if (!ok) return false;
    await confirmPayment(b.dataset.confirmPay);
    showToast('입금을 확인했어요', 'success');
  })));
  panel.querySelectorAll('[data-withdraw]').forEach((b) => b.addEventListener('click', () => act(b, async () => {
    const ok = await confirmSheet({ title: '판매를 취소할까요?', message: '학생회관에 맡긴 책이면 운영자에게 말하고 찾아가 주세요.', okText: '판매 취소', cancelText: '닫기' });
    if (!ok) return false;
    await withdrawCopy(b.dataset.withdraw);
    showToast('판매를 취소했어요');
  })));
  panel.querySelectorAll('[data-cancel-rental]').forEach((b) => b.addEventListener('click', () => act(b, async () => {
    const ok = await confirmSheet({ title: '대여 신청을 취소할까요?', message: '이미 보증금을 보냈다면 운영자에게 알려 주세요.', okText: '신청 취소', cancelText: '닫기' });
    if (!ok) return false;
    await cancelRental(b.dataset.cancelRental);
    showToast('대여 신청을 취소했어요');
  })));
  panel.querySelectorAll('[data-tip]').forEach((b) => b.addEventListener('click', () => openTipSheet(b.dataset.tip)));
  panel.querySelectorAll('[data-big]').forEach((b) => b.addEventListener('click', () => showBig(b.dataset.big, b.dataset.kind)));
}

async function act(button, fn) {
  button.disabled = true;
  try {
    const result = await fn();
    if (result === false) {
      button.disabled = false;
      return;
    }
    load();
  } catch (err) {
    showError(err);
    load();
  }
}

async function showBig(id, kind) {
  try {
    if (kind === 'buy') {
      const p = (await getMyPurchases()).find((x) => x.id === id);
      openBigView({ status: '구매 · 수령 가능', code: p.copy.code, title: textbookName(p.textbook), who: `${user.name} · ${user.phone.slice(-4)}` });
    } else {
      const r = (await getMyRentals()).rentals.find((x) => x.id === id);
      openBigView({ status: '무료 대여 · 수령 가능', code: r.copy.code, title: textbookName(r.textbook), who: `${user.name} · ${user.phone.slice(-4)}` });
    }
  } catch (err) {
    showError(err);
  }
}

function openTipSheet(rentalId) {
  openSheet({
    title: '다음 학생에게 팁 남기기',
    html: `<p class="sub">교재 상세 화면에 최근 순으로 보여요</p>
      <textarea class="input mt16" maxlength="${TIP_MAX}" placeholder="예: 3장 연습문제가 시험에 많이 나와요" data-body></textarea>
      <p class="help flex between"><span>시험 문제나 족보는 남길 수 없어요</span><span data-count>0/${TIP_MAX}</span></p>
      <div class="btn-col"><button type="button" class="btn" data-save disabled>팁 남기기</button></div>`,
    onOpen(body, close) {
      const ta = body.querySelector('[data-body]');
      const save = body.querySelector('[data-save]');
      ta.addEventListener('input', () => {
        body.querySelector('[data-count]').textContent = `${ta.value.length}/${TIP_MAX}`;
        save.disabled = !ta.value.trim();
      });
      save.addEventListener('click', async () => {
        save.disabled = true;
        try {
          await addTip({ rentalId, body: ta.value });
          close();
          showToast('팁을 남겼어요. 고마워요', 'success');
          load();
        } catch (err) {
          save.disabled = false;
          showError(err);
        }
      });
      ta.focus();
    },
  });
}
