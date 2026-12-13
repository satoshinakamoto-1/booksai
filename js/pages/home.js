import {
  getMarketStatus, getCurrentUser, getMyCourseTextbooks, extractCoursesFromTimetable, saveMyCourses,
} from '../api.js';
import {
  renderTabBar, esc, stockChip, showError, showToast, openSheet, formatDate, weekdayName,
  textbookName, LOADING_HTML, emptyHtml, goLogin,
} from '../ui.js';
import { DEMO_MODE } from '../config.js';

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
      ${DEMO_MODE ? '<button type="button" class="btn btn-soft mt8" data-sample><i class="ti ti-calendar-week" aria-hidden="true"></i>예시 시간표로 해 보기</button>' : ''}
      <div data-preview></div>
      <div data-result></div>`,
    onOpen(body, close) {
      const result = body.querySelector('[data-result]');
      async function run(file) {
        const url = URL.createObjectURL(file);
        body.querySelector('[data-preview]').innerHTML = `<img src="${url}" alt="올린 시간표" class="tt-preview">`;
        result.innerHTML = '<div class="empty"><i class="ti ti-loader-2 spin" aria-hidden="true"></i>과목을 찾고 있어요</div>';
        try {
          const { items, isDemo } = await extractCoursesFromTimetable(file);
          renderTimetableResult(result, items, close, isDemo);
        } catch (err) {
          result.innerHTML = '';
          showError(err, '시간표를 읽지 못했어요');
        }
      }
      body.querySelector('[data-file]').addEventListener('change', (e) => {
        if (e.target.files[0]) run(e.target.files[0]);
      });
      body.querySelector('[data-sample]')?.addEventListener('click', async () => run(await drawSampleTimetable()));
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

// 발표용 예시 시간표 그림 (DEMO_MODE). 시간표로 찾기에 바로 넣어 볼 수 있다.
function drawSampleTimetable() {
  const days = ['월', '화', '수', '목', '금'];
  const blocks = [
    [0, 1, 2, '경제학원론', '김도윤', '#EAF0FE', '#3B6FF0'],
    [2, 1, 2, '경제학원론', '김도윤', '#EAF0FE', '#3B6FF0'],
    [1, 3, 2, '데이터베이스', '이정훈', '#E6F6EF', '#12A26B'],
    [3, 3, 2, '데이터베이스', '이정훈', '#E6F6EF', '#12A26B'],
    [4, 0, 3, '일반심리학', '최유나', '#FDF1E6', '#E8710A'],
  ];
  const c = document.createElement('canvas');
  const left = 60; const top = 60; const cw = 140; const rh = 70;
  c.width = left + cw * 5 + 20;
  c.height = top + rh * 7 + 20;
  const x = c.getContext('2d');
  x.fillStyle = '#FFFFFF';
  x.fillRect(0, 0, c.width, c.height);
  x.strokeStyle = '#E5E8EB';
  x.fillStyle = '#4E5968';
  x.font = 'bold 22px Pretendard, sans-serif';
  days.forEach((d, i) => x.fillText(d, left + cw * i + cw / 2 - 11, 40));
  for (let r = 0; r < 7; r += 1) {
    x.fillStyle = '#8B95A1';
    x.font = '18px Pretendard, sans-serif';
    x.fillText(String(9 + r), 20, top + rh * r + 26);
    for (let d = 0; d < 5; d += 1) x.strokeRect(left + cw * d, top + rh * r, cw, rh);
  }
  for (const [d, start, len, name, prof, bg, fg] of blocks) {
    x.fillStyle = bg;
    x.fillRect(left + cw * d + 4, top + rh * start + 4, cw - 8, rh * len - 8);
    x.fillStyle = fg;
    x.font = 'bold 19px Pretendard, sans-serif';
    x.fillText(name, left + cw * d + 14, top + rh * start + 34);
    x.font = '16px Pretendard, sans-serif';
    x.fillText(prof, left + cw * d + 14, top + rh * start + 60);
  }
  return new Promise((resolve) => c.toBlob((b) => resolve(new File([b], '예시-시간표.png', { type: 'image/png' })), 'image/png'));
}
