import { getCurrentUser, getMarketStatus, getTextbookForSale, registerCopy } from '../api.js';
import { DEMO_MODE } from '../config.js';
import { DEMO_SALE_ISBNS } from '../mock-data.js';
import {
  renderTabBar, esc, formatWon, formatDate, weekdayName, coverHtml, textbookName,
  showError, showToast, compressImage, emptyHtml, LOADING_HTML,
} from '../ui.js';

renderTabBar('sell');

// 가격 권장 범위 (정가 대비)
const GUIDE = {
  clean: { min: 0.5, max: 0.6 },
  some_notes: { min: 0.4, max: 0.5 },
  many_notes: { min: 0, max: 0.3 },
};

const $ = (id) => document.getElementById(id);
const form = $('sell-form');
const isbnInput = $('isbn');
const priceInput = $('price');
const tipInput = $('tip');
const submitBtn = $('submit-btn');

const state = { found: null, photo: null, market: null, busy: false, done: false };

init();

async function init() {
  $('gate').innerHTML = LOADING_HTML;
  try {
    const [user, market] = await Promise.all([getCurrentUser(), getMarketStatus()]);
    state.market = market;
    if (!user) {
      $('gate').innerHTML = emptyHtml('ti-user', '책을 팔려면 로그인이 필요해요',
        '<a class="btn btn-soft" href="login.html?next=sell.html">로그인하기</a>');
      return;
    }
    $('gate').innerHTML = '';
    $('intro').textContent = market.inSaleWeek && market.dropoffOpen
      ? `등록하고 ${weekdayName(market.saleWeek.dropoff_ends_on)}까지 ${market.location}에 맡기면 판매가 시작돼요`
      : `등록해 두고 다음 장터 주간 월~목에 ${market.location}에 맡겨 주세요`;
    form.hidden = false;
    $('cta').hidden = false;
    if (DEMO_MODE) addDemoHelpers();
  } catch (err) {
    $('gate').innerHTML = '';
    showError(err);
  }
}

// ---------- ISBN ----------

isbnInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); findBook(); }
});
isbnInput.addEventListener('input', () => {
  if (state.found) { state.found = null; $('book-found').innerHTML = ''; $('rest').hidden = true; updateSubmit(); }
});
$('find-btn').addEventListener('click', findBook);

async function findBook() {
  const help = $('isbn-help');
  help.className = 'help';
  help.textContent = '찾고 있어요';
  try {
    const found = await getTextbookForSale(isbnInput.value);
    state.found = found;
    isbnInput.classList.remove('invalid');
    help.textContent = '이 교재가 맞는지 확인해 주세요';
    const tb = found.textbook;
    $('book-found').innerHTML = `
      <div class="card mt12 flex">
        ${coverHtml(tb)}
        <div>
          <div class="t1">${esc(textbookName(tb))}</div>
          <div class="t2">${esc(tb.author)} · ${esc(tb.publisher)}</div>
          <div class="t2">정가 ${formatWon(tb.list_price)}${found.courses.length ? ` · ${esc(found.courses.map((c) => c.name).join(', '))}` : ''}</div>
        </div>
      </div>`;
    $('rest').hidden = false;
    updatePriceGuide();
    updateSubmit();
  } catch (err) {
    state.found = null;
    $('book-found').innerHTML = '';
    $('rest').hidden = true;
    isbnInput.classList.add('invalid');
    help.className = 'help warn';
    help.textContent = err.userMessage || '교재를 찾지 못했어요';
    console.error(err);
    updateSubmit();
  }
}

// ---------- 상태와 가격 ----------

form.addEventListener('change', (e) => {
  if (e.target.name === 'condition') updatePriceGuide();
  updateSubmit();
});

priceInput.addEventListener('input', () => {
  const digits = priceInput.value.replace(/\D/g, '').slice(0, 7);
  priceInput.value = digits ? Number(digits).toLocaleString('ko-KR') : '';
  updatePriceGuide();
  updateSubmit();
});

const priceValue = () => Number(priceInput.value.replace(/\D/g, '')) || 0;
const conditionValue = () => form.querySelector('input[name=condition]:checked')?.value || null;
const round100 = (n) => Math.round(n / 100) * 100;

function updatePriceGuide() {
  if (!state.found) return;
  const list = state.found.textbook.list_price;
  const cond = conditionValue();
  const lines = [`정가 ${formatWon(list)}`];
  let max = null;
  if (cond) {
    const g = GUIDE[cond];
    max = round100(list * g.max);
    lines.push(g.min ? `권장 ${formatWon(round100(list * g.min))}~${formatWon(max)}` : `권장 ${formatWon(max)} 이하`);
  } else {
    lines.push('상태를 고르면 권장 가격을 알려 드려요');
  }
  if (state.found.pastAveragePrice) lines.push(`지난 학기 평균 ${formatWon(state.found.pastAveragePrice)}`);
  $('price-help').textContent = lines.join(' · ');

  const warn = $('price-warn');
  const price = priceValue();
  if (price > list) {
    warn.hidden = false;
    warn.textContent = '정가보다 비싸게 팔 수 없어요';
  } else if (max !== null && price > max) {
    warn.hidden = false;
    warn.textContent = '권장 가격보다 높아서 잘 안 팔릴 수 있어요';
  } else {
    warn.hidden = true;
  }
}

// ---------- 사진 ----------

$('photo').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const drop = $('photo-drop');
  drop.querySelector('.t1').textContent = '사진을 줄이고 있어요';
  try {
    state.photo = await compressImage(file);
    renderPhoto();
  } catch (err) {
    showError(err, '사진을 올리지 못했어요');
    drop.querySelector('.t1').textContent = '사진 고르기';
  }
  updateSubmit();
});

function renderPhoto() {
  const drop = $('photo-drop');
  const preview = $('photo-preview');
  if (!state.photo) {
    drop.hidden = false;
    drop.querySelector('.t1').textContent = '사진 고르기';
    preview.hidden = true;
    return;
  }
  drop.hidden = true;
  preview.hidden = false;
  preview.innerHTML = `<img src="${state.photo.dataUrl}" alt="올릴 책 사진">
    <div><div class="t1">사진을 올렸어요</div><div class="t2">${Math.ceil(state.photo.size / 1024)}KB로 줄였어요</div>
    <button type="button" class="btn-text" id="photo-remove">다시 고르기</button></div>`;
  $('photo-remove').addEventListener('click', () => {
    state.photo = null;
    renderPhoto();
    updateSubmit();
    $('photo').click();
  });
}

// ---------- 팁 ----------

tipInput.addEventListener('input', () => {
  $('tip-count').textContent = `${tipInput.value.length}/100`;
});

// ---------- 등록 ----------

function updateSubmit() {
  const price = priceValue();
  const ok = state.found && conditionValue() && price >= 100 && price <= state.found.textbook.list_price && state.photo;
  submitBtn.disabled = !ok || state.busy;
}

submitBtn.addEventListener('click', async () => {
  if (state.done) {
    location.href = 'my.html?tab=sell';
    return;
  }
  if (submitBtn.disabled) return;
  state.busy = true;
  updateSubmit();
  try {
    await registerCopy({
      isbn: state.found.textbook.isbn,
      condition: conditionValue(),
      price: priceValue(),
      photoDataUrl: state.photo.dataUrl,
      donateIfUnsold: $('donate').checked,
      tip: tipInput.value,
    });
    renderDone();
  } catch (err) {
    showError(err, '등록하지 못했어요');
    state.busy = false;
    updateSubmit();
  }
});

function renderDone() {
  const m = state.market;
  const tb = state.found.textbook;
  const when = m.inSaleWeek && m.dropoffOpen
    ? `${formatDate(m.saleWeek.dropoff_ends_on)}까지 맡길 수 있어요`
    : m.nextSaleWeek ? `다음 장터 주간 ${formatDate(m.nextSaleWeek.starts_on)}부터 맡길 수 있어요` : '다음 장터 주간에 맡겨 주세요';
  $('page').innerHTML = `
    <div class="done">
      <i class="ti ti-circle-check" aria-hidden="true"></i>
      <h1>판매 등록을 마쳤어요</h1>
      <p class="sub">월~목 중 학생회관에 맡겨 주세요</p>
      <div class="meta">
        <b class="strong">${esc(textbookName(tb))} · ${formatWon(priceValue())}</b><br>
        ${esc(m.location)} · ${when}<br>
        맡길 때 이름과 전화번호 뒷자리를 말해 주세요. 운영자가 책 코드를 붙여 드려요.
      </div>
      <button type="button" class="btn btn-secondary" id="again">한 권 더 팔기</button>
    </div>`;
  $('again').addEventListener('click', () => location.reload());
  state.done = true;
  submitBtn.disabled = false;
  submitBtn.textContent = '내 거래에서 보기';
  showToast('판매 등록을 마쳤어요', 'success');
  window.scrollTo(0, 0);
}

// ---------- 발표 시연 도우미 (DEMO_MODE) ----------

function addDemoHelpers() {
  const isbnHelp = $('isbn-help');
  const chips = document.createElement('div');
  chips.className = 'chips mt8';
  chips.innerHTML = `<span class="t2 m0" style="align-self:center">예시</span>${DEMO_SALE_ISBNS.map((isbn) =>
    `<button type="button" class="chip c-gray" data-isbn="${isbn}">${isbn}</button>`).join('')}`;
  isbnHelp.after(chips);
  chips.querySelectorAll('[data-isbn]').forEach((b) => b.addEventListener('click', () => {
    isbnInput.value = b.dataset.isbn;
    isbnInput.dispatchEvent(new Event('input'));
    findBook();
  }));

  const demoPhoto = document.createElement('button');
  demoPhoto.type = 'button';
  demoPhoto.className = 'btn-text blue';
  demoPhoto.innerHTML = '<i class="ti ti-wand" aria-hidden="true"></i>데모 사진 쓰기';
  $('photo-drop').after(demoPhoto);
  demoPhoto.addEventListener('click', async () => {
    try {
      const blob = await drawDemoCover(state.found?.textbook);
      state.photo = await compressImage(new File([blob], 'demo.png', { type: 'image/png' }));
      renderPhoto();
      updateSubmit();
    } catch (err) {
      showError(err, '데모 사진을 만들지 못했어요');
    }
  });
  const observer = new MutationObserver(() => { demoPhoto.hidden = Boolean(state.photo); });
  observer.observe($('photo-preview'), { attributes: true, attributeFilter: ['hidden'] });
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
  x.fillStyle = '#191F28';
  x.font = '32px Pretendard, sans-serif';
  x.fillText(tb ? tb.edition : '', 48, 300);
  x.fillStyle = '#8B95A1';
  x.font = '26px Pretendard, sans-serif';
  x.fillText('데모 사진', 48, 740);
  return new Promise((resolve) => c.toBlob(resolve, 'image/png'));
}
