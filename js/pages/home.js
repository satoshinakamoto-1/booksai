import {
  getMarketStatus, getCurrentUser, getMyCourseTextbooks, extractCoursesFromTimetable, saveMyCourses,
} from '../api.js';
import {
  renderTabBar, esc, stockChip, showError, showToast, openSheet, formatDate, weekdayName,
  textbookName, LOADING_HTML, emptyHtml, goLogin,
} from '../ui.js';

renderTabBar('home');

const bannerEl = document.getElementById('banner');
const listEl = document.getElementById('my-courses');

document.getElementById('search-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = e.currentTarget.q.value.trim();
  location.href = q ? `search.html?q=${encodeURIComponent(q)}` : 'search.html';
});

document.getElementById('timetable-btn').addEventListener('click', openTimetableSheet);

loadBanner();
loadMyCourses();

async function loadBanner() {
  try {
    const m = await getMarketStatus();
    if (m.inSaleWeek) {
      const w = m.saleWeek;
      bannerEl.className = 'banner';
      bannerEl.innerHTML = `<b>장터 진행 중 · ${weekdayName(w.pickup_ends_on)}까지</b>
        <span>${esc(m.location)} · ${m.dropoffOpen ? `판매 맡기기는 ${weekdayName(w.dropoff_ends_on)}까지` : '판매 맡기기는 끝났어요'}</span>`;
    } else if (m.nextEvent) {
      const e = m.nextEvent;
      const kind = e.kind === 'sale_week' ? '다음 장터 주간' : '반납 주간';
      bannerEl.className = 'banner off';
      bannerEl.innerHTML = `<b>다음 일정 · ${kind}</b><span>${formatDate(e.starts_on)}~${formatDate(e.ends_on)} · ${esc(m.location)}</span>`;
    }
  } catch (err) {
    showError(err, '장터 일정을 불러오지 못했어요');
  }
}

async function loadMyCourses() {
  listEl.innerHTML = LOADING_HTML;
  try {
    const user = await getCurrentUser();
    if (!user) {
      listEl.innerHTML = emptyHtml('ti-user', '로그인하면 내 수강 과목 교재를 볼 수 있어요',
        '<a class="btn btn-soft" href="login.html?next=index.html">로그인하기</a>');
      return;
    }
    const rows = await getMyCourseTextbooks();
    if (!rows.length) {
      listEl.innerHTML = emptyHtml('ti-notebook', '아직 저장한 과목이 없어요<br>시간표 캡처로 한 번에 찾아보세요');
      return;
    }
    listEl.innerHTML = rows.map(({ course, textbook, stock }) => `
      <a class="row" href="book.html?isbn=${encodeURIComponent(textbook.isbn)}">
        <div><div class="t1 ellipsis">${esc(course.name)}</div><div class="t2 ellipsis">${esc(textbookName(textbook))}</div></div>
        ${stockChip(stock)}
      </a>`).join('');
  } catch (err) {
    listEl.innerHTML = '';
    showError(err, '내 과목을 불러오지 못했어요');
  }
}

function openTimetableSheet() {
  openSheet({
    title: '시간표로 내 교재 찾기',
    html: `
      <p class="sub">시간표 화면을 캡처해서 올려 주세요. 사진은 과목을 찾은 뒤 바로 지워요.</p>
      <label class="photo-drop mt16">
        <input type="file" accept="image/*" class="sr-only" data-file>
        <i class="ti ti-photo-up" aria-hidden="true"></i>
        <div><div class="t1">시간표 캡처 고르기</div><div class="t2">PNG, JPG 한 장</div></div>
      </label>
      <div data-result></div>`,
    onOpen(body, close) {
      const result = body.querySelector('[data-result]');
      body.querySelector('[data-file]').addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        result.innerHTML = '<div class="empty"><i class="ti ti-loader-2 spin" aria-hidden="true"></i>과목을 찾고 있어요</div>';
        try {
          const { items, isDemo } = await extractCoursesFromTimetable(file);
          renderTimetableResult(result, items, close, isDemo);
        } catch (err) {
          result.innerHTML = '';
          showError(err, '시간표를 읽지 못했어요');
        }
      });
    },
  });
}

function renderTimetableResult(container, items, close, isDemo) {
  const matched = items.filter((it) => it.course);
  container.innerHTML = `
    ${isDemo ? '<div class="mt16"><span class="chip c-gray">데모 결과</span></div>' : ''}
    <h2${isDemo ? ' style="margin-top:8px"' : ''}>찾은 과목 ${items.length}개</h2>
    <p class="t2 m0">맞는 과목만 골라 저장해 주세요</p>
    <div class="mt8">
      ${items.map((it, i) => {
        if (!it.course) {
          return `<div class="row"><div><div class="t1">${esc(it.extracted.name)}</div><div class="t2">등록된 교재가 없는 과목이에요</div></div>${'<span class="chip c-gray">교재 없음</span>'}</div>`;
        }
        const tbs = it.textbooks.map((x) => esc(textbookName(x.textbook))).join(', ') || '연결된 교재가 없어요';
        const stock = it.textbooks[0]?.stock || { sale: 0, rent: 0 };
        return `<label class="row" style="cursor:pointer">
          <div class="flex" style="gap:12px">
            <input type="checkbox" checked value="${esc(it.course.id)}" data-i="${i}" style="width:20px;height:20px;accent-color:var(--blue);flex-shrink:0">
            <div><div class="t1">${esc(it.course.name)} <span class="muted" style="font-weight:500">· ${esc(it.course.professor)}</span></div><div class="t2">${tbs}</div></div>
          </div>
          ${stockChip(stock)}
        </label>`;
      }).join('')}
    </div>
    <div class="btn-col"><button type="button" class="btn" data-save ${matched.length ? '' : 'disabled'}>내 과목으로 저장</button></div>`;

  const saveBtn = container.querySelector('[data-save]');
  saveBtn.addEventListener('click', async () => {
    const ids = [...container.querySelectorAll('input[type=checkbox]:checked')].map((x) => x.value);
    if (!ids.length) {
      showToast('저장할 과목을 골라 주세요', 'error');
      return;
    }
    const user = await getCurrentUser();
    if (!user) {
      goLogin('index.html');
      return;
    }
    saveBtn.disabled = true;
    try {
      await saveMyCourses(ids);
      close();
      showToast('내 과목으로 저장했어요', 'success');
      loadMyCourses();
    } catch (err) {
      saveBtn.disabled = false;
      showError(err, '저장하지 못했어요');
    }
  });
}
