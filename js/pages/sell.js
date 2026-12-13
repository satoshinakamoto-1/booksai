// 책 팔기 안내: 판매 책은 학생회관에서 운영자가 등록한다. 여기서는 맡기는 방법과 가격만 미리 본다.
import { getMarketStatus, getTextbookByIsbn } from '../api.js';
import { renderTabBar, esc, formatWon, formatDate, coverHtml, textbookName, showError } from '../ui.js';
import { DEMO_MODE } from '../config.js';
import { DEMO_SALE_ISBNS } from '../mock-data.js';

renderTabBar('sell');

const GUIDE = [
  ['clean', '필기 없음', 0.5, 0.6],
  ['some_notes', '필기 조금', 0.4, 0.5],
  ['many_notes', '필기 많음', 0, 0.3],
];
const round100 = (n) => Math.round(n / 100) * 100;
const $ = (id) => document.getElementById(id);

loadWhen();

async function loadWhen() {
  try {
    const m = await getMarketStatus();
    const el = $('when');
    if (m.inSaleWeek && m.dropoffOpen) {
      el.innerHTML = `<b>지금 맡길 수 있어요</b><span>${esc(m.location)} · ${formatDate(m.saleWeek.dropoff_ends_on)}까지</span>`;
    } else if (m.nextSaleWeek) {
      el.className = 'banner off';
      el.innerHTML = `<b>다음 장터 주간에 맡겨 주세요</b><span>${formatDate(m.nextSaleWeek.starts_on)}~${formatDate(m.nextSaleWeek.dropoff_ends_on)} · ${esc(m.location)}</span>`;
    } else {
      el.className = 'banner off';
      el.innerHTML = `<b>맡기는 기간</b><span>장터 주간 월~목 · ${esc(m.location)}</span>`;
    }
  } catch (err) {
    showError(err, '장터 일정을 불러오지 못했어요');
  }
}

$('find-btn').addEventListener('click', showPrices);
$('isbn').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); showPrices(); }
});

if (DEMO_MODE) {
  $('demo-isbns').innerHTML = `<div class="chips mt8">${DEMO_SALE_ISBNS.map((i) => `<button type="button" class="chip c-gray" data-isbn="${i}">${i}</button>`).join('')}</div>`;
  $('demo-isbns').querySelectorAll('[data-isbn]').forEach((b) => b.addEventListener('click', () => {
    $('isbn').value = b.dataset.isbn;
    showPrices();
  }));
}

async function showPrices() {
  const help = $('isbn-help');
  const out = $('price-result');
  help.className = 'help';
  help.textContent = '찾고 있어요';
  try {
    const { textbook: tb, pastAveragePrice } = await getTextbookByIsbn($('isbn').value);
    help.textContent = '';
    out.innerHTML = `
      <div class="card flex">${coverHtml(tb)}<div><div class="t1">${esc(textbookName(tb))}</div><div class="t2">정가 ${formatWon(tb.list_price)}</div></div></div>
      ${GUIDE.map(([, label, lo, hi]) => `<div class="row"><div class="t1">${label}</div>
        <div class="strong">${lo ? `${formatWon(round100(tb.list_price * lo))}~${formatWon(round100(tb.list_price * hi))}` : `${formatWon(round100(tb.list_price * hi))} 이하`}</div></div>`).join('')}
      ${pastAveragePrice ? `<p class="help">지난 학기 평균 거래가 ${formatWon(pastAveragePrice)}</p>` : ''}`;
  } catch (err) {
    out.innerHTML = '';
    help.className = 'help warn';
    help.textContent = err.userMessage || '교재를 찾지 못했어요';
    console.error(err);
  }
}
