import {
  getMarketStatus, getDashboardCounts, searchAdminItems, getAttentionItems, completePickup, getReportSummary,
  findStudents, getTextbookByIsbn, intakeCopy,
  confirmDeposit, completeRentalPickup, confirmReturn, refundDeposit, markRelabeled,
  staffConfirmPayment, staffCancelPurchase, revealPhoneForStaff,
} from '../api.js';
import {
  showPendingToast, esc, chip, formatWon, formatAgo, openSheet, confirmSheet, showToast, showError,
  compressImage, coverHtml, textbookName, CONDITION_LABEL,
  PURCHASE_STATUS_LABEL, RENTAL_STATUS_LABEL, DEPOSIT_LABEL, LOADING_HTML, emptyHtml,
} from '../ui.js';
import { DEMO_MODE } from '../config.js';
import { DEMO_SALE_ISBNS, DEMO_ROLES } from '../mock-data.js';

showPendingToast();

const $ = (id) => document.getElementById(id);
const input = $('q');
let timer = null;

const STATS = [
  ['onShelf', '판매 중'],
  ['rentable', '대여 가능'],
  ['purchasing', '구매 진행 중'],
  ['readyToPickUp', '수령 가능'],
  ['pickedUp', '수령 완료'],
  ['renting', '대여 중'],
  ['returnWaiting', '반납 대기'],
];

const COPY_STATUS = {
  on_shelf: '판매 중', on_hold: '거래 중', sold: '판매 완료', rented: '대여 중',
  returned_to_seller: '찾아감', converted_to_donation: '기증 전환', lost: '미반납', withdrawn: '판매 취소',
};

const ACTIONS = {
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
$('intake-btn').addEventListener('click', () => openIntakeSheet());
$('search-form').addEventListener('submit', (e) => {
  e.preventDefault();
  loadItems();
});

loadAll();

function loadAll() {
  loadHeader();
  loadItems();
  loadAttention();
  loadReport();
}

async function loadReport() {
  try {
    const r = await getReportSummary();
    $('report').innerHTML = [
      [`${r.intake}권`, '입고'], [`${r.sold}권`, '판매'], [`${r.rented}권`, '대여'], [`${r.donated}권`, '기증 책'],
      [formatWon(r.saved), '학생들이 아낀 돈'], [formatWon(r.depositHeld), '맡아 둔 보증금'],
    ].map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('');
  } catch (err) {
    showError(err, '요약을 불러오지 못했어요');
  }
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
      const titleCode = esc(it.code);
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

// ---------- 책 받기 (학생회관 입고 등록) ----------

const GUIDE = { clean: [0.5, 0.6], some_notes: [0.4, 0.5], many_notes: [0, 0.3] };
const round100 = (n) => Math.round(n / 100) * 100;

function openIntakeSheet(keepSeller = null) {
  const f = { kind: 'sale', seller: keepSeller, found: null, photo: null };
  openSheet({
    title: '책 받기',
    html: `
      <div class="seg mt8" role="radiogroup" aria-label="받는 책 종류">
        <label><input type="radio" name="kind" value="sale" checked><span>판매 책</span></label>
        <label><input type="radio" name="kind" value="donated"><span>기증 책</span></label>
      </div>

      <div data-sale-only>
        <div class="field">
          <label class="label" for="in-student">판매 학생</label>
          <div data-student></div>
        </div>
      </div>
      <div data-donate-only hidden>
        <div class="field">
          <label class="label" for="in-donor">기증자 학번 <span class="opt">(선택)</span></label>
          <input class="input" id="in-donor" inputmode="numeric" maxlength="10" placeholder="10자리, 비워 둬도 돼요">
        </div>
      </div>

      <div class="field">
        <label class="label" for="in-isbn">ISBN</label>
        <div class="input-group">
          <input class="input" id="in-isbn" inputmode="numeric" maxlength="17" autocomplete="off" placeholder="책 뒤표지 13자리">
          <button type="button" class="btn btn-sm btn-soft" data-find>찾기</button>
        </div>
        ${DEMO_MODE ? `<div class="chips mt8">${DEMO_SALE_ISBNS.map((i) => `<button type="button" class="chip c-gray" data-isbn="${i}">${i}</button>`).join('')}</div>` : ''}
        <p class="help" data-isbn-help></p>
        <div data-book></div>
      </div>

      <fieldset class="field" style="border:none">
        <legend class="label">책 상태</legend>
        <div class="seg">
          <label><input type="radio" name="cond" value="clean"><span>필기 없음</span></label>
          <label><input type="radio" name="cond" value="some_notes"><span>필기 조금</span></label>
          <label><input type="radio" name="cond" value="many_notes"><span>필기 많음</span></label>
        </div>
      </fieldset>

      <div data-sale-only>
        <div class="field">
          <label class="label" for="in-price">가격 <span class="opt">(학생과 같이 정해요)</span></label>
          <div class="input-suffix"><input class="input" id="in-price" inputmode="numeric" autocomplete="off" placeholder="0"><span>원</span></div>
          <p class="help" data-price-help>교재를 찾으면 권장 가격을 알려 드려요</p>
          <p class="help warn" data-price-warn hidden></p>
        </div>
        <div class="field">
          <label class="check"><input type="checkbox" id="in-donate">
            <div><div class="t1">안 팔리면 기증</div><div class="t2">금요일 마감까지 안 팔리면 무료 대여 책이 돼요</div></div></label>
        </div>
        <fieldset class="field" style="border:none">
          <legend class="label">책 코드 앞글자</legend>
          <div class="seg">
            <label><input type="radio" name="prefix" value="M"><span>M · 전공</span></label>
            <label><input type="radio" name="prefix" value="G"><span>G · 교양</span></label>
          </div>
        </fieldset>
      </div>

      <div class="field">
        <span class="label">책 사진 <span class="opt">(선택)</span></span>
        <div class="flex" data-photo-row>
          <label class="btn btn-sm btn-secondary"><input type="file" accept="image/*" class="sr-only" data-photo>사진 고르기</label>
          ${DEMO_MODE ? '<button type="button" class="btn-text blue" data-demo-photo><i class="ti ti-wand" aria-hidden="true"></i>데모 사진</button>' : ''}
          <span class="t2 m0" data-photo-info></span>
        </div>
      </div>

      <div class="btn-col"><button type="button" class="btn" data-submit disabled>등록하고 코드 받기</button></div>`,
    onOpen(body, close) {
      const q = (sel) => body.querySelector(sel);
      const kindVal = () => body.querySelector('input[name=kind]:checked').value;
      const condVal = () => body.querySelector('input[name=cond]:checked')?.value || null;
      const priceVal = () => Number(q('#in-price').value.replace(/\D/g, '')) || 0;

      function renderStudent() {
        const box = q('[data-student]');
        if (f.seller) {
          box.innerHTML = `<div class="card flex between m0" style="margin:0">
            <div><div class="t1">${esc(f.seller.name)}</div><div class="t2">${esc(f.seller.student_no)} · ${esc(f.seller.dept)} · ${esc(f.seller.last4)}</div></div>
            <button type="button" class="btn-text blue" data-change-student>바꾸기</button></div>`;
          q('[data-change-student]').addEventListener('click', () => { f.seller = null; renderStudent(); update(); });
          return;
        }
        box.innerHTML = `<input class="input" id="in-student" autocomplete="off" placeholder="학번, 이름, 전화번호 뒷자리">
          ${DEMO_MODE ? '<div class="chips mt8"><button type="button" class="chip c-gray" data-demo-seller>김서연 (데모)</button></div>' : ''}
          <div data-student-results></div>`;
        let t = null;
        q('#in-student').addEventListener('input', (e) => {
          clearTimeout(t);
          t = setTimeout(async () => {
            const list = await findStudents(e.target.value);
            const res = q('[data-student-results]');
            if (!res) return;
            res.innerHTML = list.length
              ? list.map((p) => `<button type="button" class="row" style="width:100%;text-align:left" data-pick="${esc(p.id)}">
                  <div><div class="t1">${esc(p.name)}</div><div class="t2">${esc(p.student_no)} · ${esc(p.dept)} · ${esc(p.last4)}</div></div>
                  <i class="ti ti-chevron-right muted" aria-hidden="true"></i></button>`).join('')
              : (e.target.value.trim().length >= 2 ? '<p class="help">찾는 학생이 없어요. 먼저 웹에 가입해 달라고 안내해 주세요</p>' : '');
            res.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => {
              f.seller = list.find((p) => p.id === b.dataset.pick);
              renderStudent();
              update();
            }));
          }, 150);
        });
        q('[data-demo-seller]')?.addEventListener('click', async () => {
          const list = await findStudents('김서연');
          f.seller = list.find((p) => p.id === DEMO_ROLES.seller) || list[0];
          renderStudent();
          update();
        });
      }

      async function findBook() {
        const help = q('[data-isbn-help]');
        help.className = 'help';
        help.textContent = '찾고 있어요';
        try {
          f.found = await getTextbookByIsbn(q('#in-isbn').value);
          const tb = f.found.textbook;
          help.textContent = '';
          q('[data-book]').innerHTML = `<div class="card flex mt8" style="margin-bottom:0">${coverHtml(tb)}<div>
            <div class="t1">${esc(textbookName(tb))}</div>
            <div class="t2">정가 ${formatWon(tb.list_price)} · ${esc(f.found.courses.map((c) => `${c.name}(${c.is_liberal ? '교양' : '전공'})`).join(', ') || '연결 과목 없음')}</div></div></div>`;
          const pre = body.querySelector(`input[name=prefix][value=${f.found.suggestedPrefix}]`);
          if (pre) pre.checked = true;
        } catch (err) {
          f.found = null;
          q('[data-book]').innerHTML = '';
          help.className = 'help warn';
          help.textContent = err.userMessage || '교재를 찾지 못했어요';
          console.error(err);
        }
        update();
      }

      function update() {
        const sale = kindVal() === 'sale';
        body.querySelectorAll('[data-sale-only]').forEach((el) => { el.hidden = !sale; });
        q('[data-donate-only]').hidden = sale;
        const warn = q('[data-price-warn]');
        warn.hidden = true;
        if (f.found && sale) {
          const lp = f.found.textbook.list_price;
          const parts = [`정가 ${formatWon(lp)}`];
          const c = condVal();
          let max = null;
          if (c) {
            const [lo, hi] = GUIDE[c];
            max = round100(lp * hi);
            parts.push(lo ? `권장 ${formatWon(round100(lp * lo))}~${formatWon(max)}` : `권장 ${formatWon(max)} 이하`);
          }
          if (f.found.pastAveragePrice) parts.push(`지난 학기 평균 ${formatWon(f.found.pastAveragePrice)}`);
          q('[data-price-help]').textContent = parts.join(' · ');
          const p = priceVal();
          if (p > lp) { warn.hidden = false; warn.textContent = '정가보다 비싸게 팔 수 없어요'; }
          else if (max !== null && p > max) { warn.hidden = false; warn.textContent = '권장 가격보다 높아서 잘 안 팔릴 수 있어요'; }
        }
        const ok = f.found && condVal() && (!sale || (f.seller && priceVal() >= 100 && priceVal() <= f.found.textbook.list_price
          && body.querySelector('input[name=prefix]:checked')));
        q('[data-submit]').disabled = !ok;
      }

      async function setPhoto(file) {
        try {
          f.photo = await compressImage(file);
          q('[data-photo-info]').textContent = `${Math.ceil(f.photo.size / 1024)}KB로 줄였어요`;
        } catch (err) {
          showError(err, '사진을 올리지 못했어요');
        }
      }

      body.addEventListener('change', (e) => {
        if (e.target.name === 'kind' || e.target.name === 'cond' || e.target.name === 'prefix') update();
      });
      q('#in-price').addEventListener('input', (e) => {
        const d = e.target.value.replace(/\D/g, '').slice(0, 7);
        e.target.value = d ? Number(d).toLocaleString('ko-KR') : '';
        update();
      });
      q('#in-isbn').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); findBook(); } });
      q('[data-find]').addEventListener('click', findBook);
      body.querySelectorAll('[data-isbn]').forEach((b) => b.addEventListener('click', () => { q('#in-isbn').value = b.dataset.isbn; findBook(); }));
      q('[data-photo]').addEventListener('change', (e) => { if (e.target.files[0]) setPhoto(e.target.files[0]); e.target.value = ''; });
      q('[data-demo-photo]')?.addEventListener('click', async () => setPhoto(await drawDemoCover(f.found?.textbook)));

      q('[data-submit]').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        const sale = kindVal() === 'sale';
        try {
          const { code, title } = await intakeCopy({
            kind: kindVal(),
            sellerId: f.seller?.id,
            donorStudentNo: q('#in-donor').value.trim(),
            isbn: f.found.textbook.isbn,
            condition: condVal(),
            price: priceVal(),
            donateIfUnsold: q('#in-donate').checked,
            prefix: body.querySelector('input[name=prefix]:checked')?.value,
            photoDataUrl: f.photo?.dataUrl,
          });
          const seller = f.seller;
          body.innerHTML = `
            <div class="code-big">${esc(code)}</div>
            <p class="sub" style="text-align:center">포스트잇에 적어 책에 붙여 주세요</p>
            <div class="meta">${esc(title)} · ${sale ? `${esc(seller.name)} 학생 · ${formatWon(priceVal())} · ${CONDITION_LABEL[condVal()]}<br>지금부터 판매 중으로 보여요` : '기증 책 · 지금부터 무료 대여 가능으로 보여요'}</div>
            <div class="btn-col">
              ${sale ? '<button type="button" class="btn btn-soft" data-more>같은 학생 책 더 받기</button>' : '<button type="button" class="btn btn-soft" data-more>기증 책 더 받기</button>'}
              <button type="button" class="btn" data-close>다 붙였어요</button>
            </div>`;
          body.querySelector('[data-more]').addEventListener('click', () => { close(); openIntakeSheet(sale ? seller : null); });
          showToast(`${code}를 발급했어요`, 'success');
          loadAll();
        } catch (err) {
          btn.disabled = false;
          showError(err, '등록하지 못했어요');
        }
      });

      renderStudent();
      update();
    },
  });
}

function drawDemoCover(tb) {
  const c = document.createElement('canvas');
  c.width = 600;
  c.height = 800;
  const x = c.getContext('2d');
  x.fillStyle = '#EAF0FE';
  x.fillRect(0, 0, 600, 800);
  x.fillStyle = '#3B6FF0';
  x.fillRect(0, 0, 600, 220);
  x.fillStyle = '#FFFFFF';
  x.font = 'bold 44px Pretendard, sans-serif';
  x.fillText(tb ? tb.title : '교재', 48, 130);
  x.fillStyle = '#8B95A1';
  x.font = '26px Pretendard, sans-serif';
  x.fillText('데모 사진', 48, 740);
  return new Promise((resolve) => c.toBlob((b) => resolve(new File([b], 'demo.png', { type: 'image/png' })), 'image/png'));
}
