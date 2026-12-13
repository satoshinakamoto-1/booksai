import {
  getMarketStatus, getDashboardCounts, searchAdminItems, getAttentionItems, checkInCopy, completePickup,
  confirmDeposit, completeRentalPickup, confirmReturn, refundDeposit, markRelabeled,
  staffConfirmPayment, staffCancelPurchase, revealPhoneForStaff,
} from '../api.js';
import {
  renderAdminNav, esc, chip, formatWon, formatAgo, openSheet, confirmSheet, showToast, showError,
  PURCHASE_STATUS_LABEL, RENTAL_STATUS_LABEL, DEPOSIT_LABEL, LOADING_HTML, emptyHtml,
} from '../ui.js';

renderAdminNav('dashboard');

const $ = (id) => document.getElementById(id);
const input = $('q');
let timer = null;

const STATS = [
  ['registered', '입고 대기'],
  ['onShelf', '판매 중'],
  ['purchasing', '구매 진행 중'],
  ['readyToPickUp', '수령 가능'],
  ['pickedUp', '수령 완료'],
  ['renting', '대여 중'],
  ['returnWaiting', '반납 대기'],
];

const COPY_STATUS = {
  registered: '입고 대기', on_shelf: '판매 중', on_hold: '거래 중', sold: '판매 완료', rented: '대여 중',
  returned_to_seller: '찾아감', converted_to_donation: '기증 전환', lost: '미반납', withdrawn: '판매 취소',
};

const ACTIONS = {
  checkIn: { label: '입고 확인', cls: 'btn-soft' },
  completePickup: { label: '수령 완료', cls: 'btn-green' },
  confirmDeposit: { label: '보증금 입금 확인', cls: 'btn-soft' },
  completeRentalPickup: { label: '수령 완료', cls: 'btn-green' },
  confirmReturn: { label: '반납 확인', cls: 'btn-soft' },
  refundDeposit: { label: '보증금 환불 완료', cls: 'btn-soft' },
};

input.addEventListener('input', () => {
  clearTimeout(timer);
  timer = setTimeout(loadItems, 200);
});
$('search-form').addEventListener('submit', (e) => {
  e.preventDefault();
  loadItems();
});

loadAll();

function loadAll() {
  loadHeader();
  loadItems();
  loadAttention();
}

async function loadHeader() {
  try {
    const [m, counts] = await Promise.all([getMarketStatus(), getDashboardCounts()]);
    $('market-sub').textContent = m.inSaleWeek ? `장터 주간 ${m.dayIndex}일차 · ${m.location}` : `장터 주간이 아니에요 · ${m.location}`;
    $('stats').innerHTML = STATS.map(([k, label]) => `<div><b>${counts[k]}</b><span>${label}</span></div>`).join('');
  } catch (err) {
    showError(err, '숫자를 불러오지 못했어요');
  }
}

const person = (role, p) => (p ? `${role} ${esc(p.name)} · ${esc(p.last4)}` : '');

function describe(it) {
  if (it.rental) {
    const r = it.rental;
    const deposit = r.status === 'requested' ? '' : ` · ${DEPOSIT_LABEL[r.deposit_status]}`;
    return `${person('대여자', r.user)} · ${RENTAL_STATUS_LABEL[r.status]}${deposit}`;
  }
  if (it.purchase) {
    const p = it.purchase;
    return `${person('구매자', p.buyer)} · ${PURCHASE_STATUS_LABEL[p.status]}`;
  }
  if (it.copyStatus === 'registered') return `${person('판매자', it.seller)} · 아직 맡기지 않음`;
  if (it.kind === 'donated') return `기증 책 · ${COPY_STATUS[it.copyStatus]}`;
  return `${person('판매자', it.seller)} · ${formatWon(it.price)}`;
}

async function loadItems() {
  const q = input.value.trim();
  const box = $('items');
  $('list-title').textContent = q ? `검색 결과 · ${q}` : '처리할 일';
  box.innerHTML = LOADING_HTML;
  try {
    const items = await searchAdminItems(q);
    if (input.value.trim() !== q) return;
    if (!items.length) {
      box.innerHTML = emptyHtml(q ? 'ti-search-off' : 'ti-checks', q ? '찾는 책이나 사람이 없어요' : '지금 처리할 일이 없어요');
      return;
    }
    box.innerHTML = items.map((it) => {
      const a = it.action && ACTIONS[it.action];
      const titleCode = it.code ? esc(it.code) : '<span class="muted">코드 없음</span>';
      const right = a
        ? `<button type="button" class="btn btn-sm ${a.cls}" data-act="${it.action}" data-copy="${esc(it.copyId)}">${a.label}</button>`
        : chip(COPY_STATUS[it.copyStatus], 'gray');
      return `<div class="row">
        <div><div class="t1">${titleCode} ${esc(it.title)}</div><div class="t2">${describe(it)}</div></div>
        <div class="row-actions">${right}</div>
      </div>`;
    }).join('');
    box.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => runAction(b, items.find((x) => x.copyId === b.dataset.copy))));
  } catch (err) {
    box.innerHTML = '';
    showError(err, '목록을 불러오지 못했어요');
  }
}

async function runAction(button, item) {
  if (item.action === 'checkIn') {
    openCheckInSheet(item);
    return;
  }
  const calls = {
    completePickup: () => completePickup(item.purchase.id),
    confirmDeposit: () => confirmDeposit(item.rental.id),
    completeRentalPickup: () => completeRentalPickup(item.rental.id),
    confirmReturn: () => confirmReturn(item.rental.id),
    refundDeposit: () => refundDeposit(item.rental.id),
  };
  const done = {
    completePickup: `${item.code} 수령 완료했어요`,
    confirmDeposit: '보증금 입금을 확인했어요',
    completeRentalPickup: `${item.code} 수령 완료했어요`,
    confirmReturn: `${item.code} 반납을 확인했어요. 보증금을 돌려주세요`,
    refundDeposit: '보증금 환불을 기록했어요',
  };
  button.disabled = true;
  try {
    await calls[item.action]();
    showToast(done[item.action], 'success');
    loadAll();
  } catch (err) {
    button.disabled = false;
    showError(err);
  }
}

function openCheckInSheet(item) {
  const courseText = item.courses.length
    ? item.courses.map((c) => `${esc(c.name)}(${c.is_liberal ? '교양' : '전공'})`).join(', ')
    : '연결된 과목이 없어요';
  openSheet({
    title: '입고 확인',
    html: `
      <div class="t1 mt8">${esc(item.title)} · ${formatWon(item.price)}</div>
      <div class="t2">${person('판매자', item.seller)}</div>
      <div class="meta">연결 과목: ${courseText}</div>
      <fieldset style="border:none">
        <legend class="label">책 코드 앞글자</legend>
        <div class="seg">
          <label><input type="radio" name="prefix" value="M" ${item.suggestedPrefix === 'M' ? 'checked' : ''}><span>M · 전공</span></label>
          <label><input type="radio" name="prefix" value="G" ${item.suggestedPrefix === 'G' ? 'checked' : ''}><span>G · 교양</span></label>
        </div>
      </fieldset>
      <div class="btn-col"><button type="button" class="btn" data-go>입고 확인하고 코드 받기</button></div>`,
    onOpen(body) {
      const go = body.querySelector('[data-go]');
      go.addEventListener('click', async () => {
        go.disabled = true;
        try {
          const prefix = body.querySelector('input[name=prefix]:checked').value;
          const { code } = await checkInCopy(item.copyId, prefix);
          body.innerHTML = `
            <div class="code-big">${esc(code)}</div>
            <p class="sub" style="text-align:center">포스트잇에 적어 책에 붙여 주세요</p>
            <div class="btn-col"><button type="button" class="btn" data-close>다 붙였어요</button></div>`;
          loadAll();
        } catch (err) {
          go.disabled = false;
          showError(err);
        }
      });
    },
  });
}

async function loadAttention() {
  const box = $('attention');
  box.innerHTML = LOADING_HTML;
  try {
    const { transfers, relabels } = await getAttentionItems();
    if (!transfers.length && !relabels.length) {
      box.innerHTML = emptyHtml('ti-mood-check', '지금 확인할 일이 없어요');
      return;
    }
    box.innerHTML = `
      ${transfers.map((t) => `
        <div class="attention orange">
          <div class="card-head"><div class="t1">${esc(t.code)} ${esc(t.title)}</div>${chip('입금 확인 없음', 'orange')}</div>
          <div class="t2">${formatWon(t.price)} · ${formatAgo(t.transfer_reported_at)}에 송금했다고 알림</div>
          <div class="contact">구매자 ${esc(t.buyer.name)} · <span data-phone="buyer" data-p="${esc(t.purchaseId)}">${esc(t.buyer.last4)} <button type="button" class="btn-text blue">번호 보기</button></span></div>
          <div class="contact">판매자 ${esc(t.seller.name)} · <span data-phone="seller" data-p="${esc(t.purchaseId)}">${esc(t.seller.last4)} <button type="button" class="btn-text blue">번호 보기</button></span></div>
          <p class="t2 mt8">양쪽에 연락해 송금 여부를 확인한 뒤 처리해 주세요</p>
          <div class="btn-row">
            <button type="button" class="btn btn-sm btn-secondary" data-cancel="${esc(t.purchaseId)}">구매 취소</button>
            <button type="button" class="btn btn-sm" data-paid="${esc(t.purchaseId)}">입금 확인 처리</button>
          </div>
        </div>`).join('')}
      ${relabels.map((r) => `
        <div class="attention">
          <div class="t1">포스트잇을 ${esc(r.code)}로 바꿔 주세요</div>
          <div class="t2">이전 코드 ${esc(r.prevCode)} · ${esc(r.title)} · 기증으로 바뀐 책이에요</div>
          <div class="btn-row"><button type="button" class="btn btn-sm btn-soft" data-relabel="${esc(r.copyId)}">바꿨어요</button></div>
        </div>`).join('')}`;

    box.querySelectorAll('[data-phone]').forEach((el) => el.querySelector('button').addEventListener('click', async () => {
      try {
        const phone = await revealPhoneForStaff(el.dataset.p, el.dataset.phone);
        el.innerHTML = `<a href="tel:${esc(phone)}">${esc(phone)}</a>`;
      } catch (err) {
        showError(err);
      }
    }));
    box.querySelectorAll('[data-paid]').forEach((b) => b.addEventListener('click', () => attentionAction(b, async () => {
      if (!(await confirmSheet({ title: '입금 확인 처리할까요?', message: '판매자에게 입금을 확인했을 때만 눌러 주세요. 구매자 화면이 수령 가능으로 바뀌어요.', okText: '입금 확인 처리' }))) return false;
      await staffConfirmPayment(b.dataset.paid);
      showToast('입금 확인 처리했어요', 'success');
    })));
    box.querySelectorAll('[data-cancel]').forEach((b) => b.addEventListener('click', () => attentionAction(b, async () => {
      if (!(await confirmSheet({ title: '구매를 취소할까요?', message: '책이 다시 판매 중으로 바뀌고 판매자 번호가 숨겨져요. 이미 송금했다면 판매자가 돌려줘야 해요.', okText: '구매 취소' }))) return false;
      await staffCancelPurchase(b.dataset.cancel);
      showToast('구매를 취소했어요');
    })));
    box.querySelectorAll('[data-relabel]').forEach((b) => b.addEventListener('click', () => attentionAction(b, async () => {
      await markRelabeled(b.dataset.relabel);
      showToast('포스트잇 교체를 기록했어요', 'success');
    })));
  } catch (err) {
    box.innerHTML = '';
    showError(err, '확인 필요 목록을 불러오지 못했어요');
  }
}

async function attentionAction(button, fn) {
  button.disabled = true;
  try {
    const r = await fn();
    if (r === false) {
      button.disabled = false;
      return;
    }
    loadAll();
  } catch (err) {
    button.disabled = false;
    showError(err);
  }
}
