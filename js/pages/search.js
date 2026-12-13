import { searchTextbooks } from '../api.js';
import { renderTabBar, esc, chip, stockText, textbookName, showError, LOADING_HTML, emptyHtml } from '../ui.js';

renderTabBar('search');

const form = document.getElementById('search-form');
const input = document.getElementById('q');
const clearBtn = document.getElementById('clear');
const titleEl = document.getElementById('result-title');
const resultsEl = document.getElementById('results');

input.value = new URLSearchParams(location.search).get('q') || '';
if (!input.value) input.focus();

let timer = null;
let lastRun = 0;

input.addEventListener('input', () => {
  clearTimeout(timer);
  timer = setTimeout(run, 200);
});
form.addEventListener('submit', (e) => {
  e.preventDefault();
  input.blur();
  run();
});
clearBtn.addEventListener('click', () => {
  input.value = '';
  input.focus();
  run();
});

run();

async function run() {
  const q = input.value.trim();
  clearBtn.hidden = !q;
  const url = new URL(location.href);
  if (q) url.searchParams.set('q', q); else url.searchParams.delete('q');
  history.replaceState(null, '', url);

  const runId = ++lastRun;
  resultsEl.innerHTML = LOADING_HTML;
  try {
    const results = await searchTextbooks(q);
    if (runId !== lastRun) return;
    titleEl.textContent = q ? `검색 결과 ${results.length}개` : '모든 교재';
    if (!results.length) {
      resultsEl.innerHTML = emptyHtml('ti-book-off', '찾는 교재가 없어요<br>과목명이나 교수명으로도 찾아보세요');
      return;
    }
    resultsEl.innerHTML = results.map(({ textbook, courses, stock }) => {
      const first = courses[0];
      const courseText = first
        ? `${first.name} · ${first.professor} 교수${courses.length > 1 ? ` 외 ${courses.length - 1}과목` : ''}`
        : '연결된 과목 없음';
      const has = stock.sale || stock.rent;
      return `<a class="row" href="book.html?isbn=${encodeURIComponent(textbook.isbn)}">
        <div><div class="t1 ellipsis">${esc(textbookName(textbook))}</div><div class="t2 ellipsis">${esc(courseText)}</div></div>
        ${chip(stockText(stock), has ? 'blue' : 'gray')}
      </a>`;
    }).join('');
  } catch (err) {
    resultsEl.innerHTML = '';
    showError(err, '검색하지 못했어요');
  }
}
