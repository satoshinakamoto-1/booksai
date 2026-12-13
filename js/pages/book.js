import { getTextbookDetail, getCurrentUser, getMarketStatus, startPurchase, requestRental } from '../api.js';
import {
  renderTabBar, esc, formatWon, formatDate, weekdayName, copyChip, coverHtml, textbookName, chip,
  CONDITION_LABEL, showError, flashToast, goLogin, openPhotoView, LOADING_HTML, emptyHtml,
} from '../ui.js';
import { DEPOSIT_AMOUNT, HOLD_HOURS } from '../config.js';

renderTabBar('search');

const detailEl = document.getElementById('detail');
const ctaEl = document.getElementById('cta');
const ctaBtn = document.getElementById('cta-btn');
const isbn = new URLSearchParams(location.search).get('isbn');

document.getElementById('back').addEventListener('click', () => {
  if (history.length > 1 && document.referrer) history.back();
  else location.href = 'search.html';
});

let state = { detail: null, user: null, market: null, selectedId: null, busy: false };

load();

async function load() {
  if (!isbn) {
    detailEl.innerHTML = emptyHtml('ti-book-off', '교재 정보가 없어요', '<a class="btn btn-soft" href="search.html">교재 검색하기</a>');
    return;
  }
  detailEl.innerHTML = LOADING_HTML;
  try {
    const [detail, user, market] = await Promise.all([getTextbookDetail(isbn), getCurrentUser(), getMarketStatus()]);
    state = { ...state, detail, user, market };
    const firstAvailable = detail.copies.find((c) => !c.isMine && (c.kind === 'sale' || market.inSaleWeek)) || detail.copies.find((c) => !c.isMine);
    state.selectedId = firstAvailable?.id || null;
    document.title = `${textbookName(detail.textbook)} · 책사이`;
    render();
  } catch (err) {
    detailEl.innerHTML = emptyHtml('ti-book-off', '교재를 불러오지 못했어요', '<a class="btn btn-soft" href="search.html">교재 검색하기</a>');
    showError(err);
  }
}

function render() {
  const { detail, market } = state;
  const tb = detail.textbook;
  const courses = detail.courses;
  const copies = detail.copies;
  const courseLine = courses.length ? `${courses[0].name}${courses.length > 1 ? ` 외 ${courses.length - 1}과목` : ''}` : '연결된 과목 없음';

  let metaText;
  if (!copies.length) metaText = `지금은 ${esc(market.location)}에 있는 책이 없어요`;
  else if (market.inSaleWeek) metaText = `${esc(market.location)}에 ${copies.length}권 있어요 · ${weekdayName(market.saleWeek.pickup_ends_on)}까지 받아 가세요`;
  else metaText = `${esc(market.location)}에 ${copies.length}권 있어요 · 무료 대여는 다음 장터 주간에 신청할 수 있어요`;

  detailEl.innerHTML = `
    <div class="flex">
      ${coverHtml(tb)}
      <div>
        <div class="book-title">${esc(textbookName(tb))}</div>
        <div class="t2">정가 ${formatWon(tb.list_price)} · ${esc(courseLine)}</div>
        <div class="t2">${esc(tb.author)} · ${esc(tb.publisher)}</div>
      </div>
    </div>
    <div class="meta">${metaText}</div>

    ${courses.length ? `<div class="chips">${courses.map((c) => chip(`${c.name} · ${c.professor}`, 'gray')).join('')}</div>` : ''}

    <h2>${esc(market.location)}에 있는 책</h2>
    <div id="copies" role="radiogroup" aria-label="책 고르기">
      ${copies.length ? copies.map(copyCard).join('') : emptyHtml('ti-books-off', '지금 있는 책이 없어요<br>장터 주간에 다시 확인해 주세요')}
    </div>

    <h2>이전 대여자 팁</h2>
    ${detail.tips.length
      ? detail.tips.map((t) => `<div class="row"><div><div class="text-2" style="font-size:14px">“${esc(t.body)}”</div><div class="t2">${formatDate(t.created_at.slice(0, 10))}</div></div></div>`).join('')
      : '<p class="t2">아직 남겨진 팁이 없어요</p>'}
  `;

  detailEl.querySelectorAll('[data-copy]').forEach((el) => {
    el.addEventListener('click', () => {
      state.selectedId = el.dataset.copy;
      render();
    });
  });
  detailEl.querySelectorAll('[data-photo]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      openPhotoView(el.dataset.photo);
    });
  });
  renderCta();
}

function copyCard(c) {
  const sel = c.id === state.selectedId;
  const right = c.kind === 'donated' ? `보증금 ${formatWon(DEPOSIT_AMOUNT)}` : CONDITION_LABEL[c.condition];
  const body = c.kind === 'donated'
    ? `<div class="price" style="color:var(--green)">무료</div><div class="t2">${CONDITION_LABEL[c.condition]}</div>`
    : `<div class="price">${formatWon(c.price)}</div>`;
  const photo = c.photo_url ? `<span class="btn-text blue" data-photo="${esc(c.photo_url)}" role="button" tabindex="0"><i class="ti ti-photo"></i>사진 보기</span>` : '';
  return `<button type="button" class="card ${sel ? 'sel' : ''} ${c.isMine ? 'dim' : ''}" data-copy="${esc(c.id)}" role="radio" aria-checked="${sel}" ${c.isMine ? 'disabled' : ''}>
    <div class="card-head">${copyChip(c)}<span class="t2 m0">${esc(right)}</span></div>
    ${body}
    ${c.isMine ? '<div class="t2">내가 올린 책이에요</div>' : photo}
  </button>`;
}

function renderCta() {
  const copy = state.detail.copies.find((c) => c.id === state.selectedId);
  if (!copy) {
    ctaEl.hidden = true;
    return;
  }
  ctaEl.hidden = false;
  ctaBtn.disabled = false;
  if (copy.kind === 'sale') {
    ctaBtn.textContent = `구매하기 · ${HOLD_HOURS}시간 동안 잡아 둬요`;
  } else if (!state.market.inSaleWeek) {
    ctaBtn.textContent = '다음 장터 주간에 신청할 수 있어요';
    ctaBtn.disabled = true;
  } else {
    ctaBtn.textContent = `무료 대여 신청 · 보증금 ${formatWon(DEPOSIT_AMOUNT)}`;
  }
}

ctaBtn.addEventListener('click', async () => {
  const copy = state.detail?.copies.find((c) => c.id === state.selectedId);
  if (!copy || state.busy) return;
  if (!state.user) {
    goLogin(`book.html?isbn=${encodeURIComponent(isbn)}`);
    return;
  }
  state.busy = true;
  ctaBtn.disabled = true;
  try {
    if (copy.kind === 'sale') {
      await startPurchase(copy.id);
      flashToast(`구매를 시작했어요. ${HOLD_HOURS}시간 안에 송금해 주세요`);
      location.href = 'my.html?tab=buy';
    } else {
      await requestRental(copy.id);
      flashToast('무료 대여를 신청했어요. 24시간 안에 보증금을 보내 주세요');
      location.href = 'my.html?tab=rent';
    }
  } catch (err) {
    showError(err);
    state.busy = false;
    load();
  }
});
