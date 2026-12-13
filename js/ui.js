// 여러 화면에서 쓰는 UI 함수. 데이터 통신은 하지 않는다.

import { PHOTO_MAX_BYTES } from './config.js';

// ---------- 글자 ----------

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

export function formatWon(n) {
  return `${Number(n || 0).toLocaleString('ko-KR')}원`;
}

const WEEKDAYS = '일월화수목금토';

export function parseDate(iso) {
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

// "3월 2일(화)"
export function formatDate(iso) {
  const d = parseDate(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일(${WEEKDAYS[d.getDay()]})`;
}

export function weekdayName(iso) {
  return `${WEEKDAYS[parseDate(iso).getDay()]}요일`;
}

export function daysUntil(fromIso, toIso) {
  return Math.round((parseDate(toIso) - parseDate(fromIso)) / 86400000);
}

// "1시간 32분"
export function formatRemaining(ms) {
  if (ms <= 0) return '0분';
  const totalMin = Math.ceil(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (!h) return `${m}분`;
  return m ? `${h}시간 ${m}분` : `${h}시간`;
}

export function formatAgo(iso) {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return '방금';
  if (min < 60) return `${min}분 전`;
  const h = Math.floor(min / 60);
  if (h < 48) return `${h}시간 전`;
  return `${Math.floor(h / 24)}일 전`;
}

export function maskName(name) {
  if (!name) return '';
  return name[0] + '○'.repeat(Math.max(name.length - 1, 1));
}

export function formatPhoneInput(value) {
  const d = String(value).replace(/\D/g, '').slice(0, 11);
  if (d.length < 4) return d;
  if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
}

export function textbookName(tb) {
  return tb ? `${tb.title} ${tb.edition}` : '';
}

// ---------- 라벨과 칩 ----------

export const CONDITION_LABEL = { clean: '필기 없음', some_notes: '필기 조금', many_notes: '필기 많음' };

export const PURCHASE_STATUS_LABEL = {
  holding: '송금 대기', transfer_reported: '입금 확인 대기', paid: '수령 가능',
  picked_up: '수령 완료', expired: '선점 만료', cancelled: '구매 취소',
};

export const RENTAL_STATUS_LABEL = {
  requested: '보증금 송금 대기', ready: '수령 가능', active: '대여 중',
  returned: '반납 완료', lost: '미반납', expired: '신청 만료',
};

export const DEPOSIT_LABEL = {
  waiting: '보증금 송금 대기', paid: '보증금 받음', refunded: '보증금 돌려받음', forfeited: '보증금 운영비 전환',
};

export function chip(text, color = 'blue') {
  return `<span class="chip c-${color}">${esc(text)}</span>`;
}

// 홈: "판매 3 · 대여 1"
export function stockChip(stock) {
  if (!stock.sale && !stock.rent) return chip('재고 없음', 'gray');
  const parts = [];
  if (stock.sale) parts.push(`판매 ${stock.sale}`);
  if (stock.rent) parts.push(`대여 ${stock.rent}`);
  return chip(parts.join(' · '), 'blue');
}

// 검색: "판매 3권 · 무료 대여 1권"
export function stockText(stock) {
  if (!stock.sale && !stock.rent) return '재고 없음';
  const parts = [];
  if (stock.sale) parts.push(`판매 ${stock.sale}권`);
  if (stock.rent) parts.push(`무료 대여 ${stock.rent}권`);
  return parts.join(' · ');
}

export function copyChip(copy) {
  return copy.kind === 'donated'
    ? chip(`무료 대여 · ${copy.code}`, 'green')
    : chip(`판매 · ${copy.code}`, 'blue');
}

export function coverHtml(textbook, size = '') {
  const img = textbook?.cover_url ? `<img src="${esc(textbook.cover_url)}" alt="">` : '<i class="ti ti-book-2" aria-hidden="true"></i>';
  return `<div class="cover ${size}">${img}</div>`;
}

export const LOADING_HTML = '<div class="empty"><i class="ti ti-loader-2 spin" aria-hidden="true"></i>불러오는 중이에요</div>';

export function emptyHtml(icon, message, actionHtml = '') {
  return `<div class="empty"><i class="ti ${icon}" aria-hidden="true"></i>${message}${actionHtml}</div>`;
}

// ---------- 토스트 ----------

let toastWrap = null;
const FLASH_KEY = 'booksai-flash';

export function showToast(message, type = 'info') {
  if (!toastWrap) {
    toastWrap = document.createElement('div');
    toastWrap.className = 'toast-wrap';
    toastWrap.setAttribute('role', 'status');
    toastWrap.setAttribute('aria-live', 'polite');
    document.body.append(toastWrap);
  }
  const icon = { error: 'ti-alert-circle', success: 'ti-circle-check' }[type] || 'ti-info-circle';
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<i class="ti ${icon}" aria-hidden="true"></i><span>${esc(message)}</span>`;
  toastWrap.append(el);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 220);
  }, 2800);
}

export function showError(err, fallback = '문제가 생겼어요. 다시 시도해 주세요') {
  console.error(err);
  showToast(err?.userMessage || fallback, 'error');
}

// 다음 화면으로 넘어간 뒤 보여 줄 토스트
export function flashToast(message, type = 'success') {
  sessionStorage.setItem(FLASH_KEY, JSON.stringify({ message, type }));
}

function showPendingToast() {
  const raw = sessionStorage.getItem(FLASH_KEY);
  if (!raw) return;
  sessionStorage.removeItem(FLASH_KEY);
  try {
    const { message, type } = JSON.parse(raw);
    showToast(message, type);
  } catch (err) {
    console.error(err);
  }
}

// ---------- 탭과 메뉴 ----------

const STUDENT_TABS = [
  { key: 'home', href: 'index.html', icon: 'ti-home', label: '홈' },
  { key: 'search', href: 'search.html', icon: 'ti-search', label: '검색' },
  { key: 'sell', href: 'sell.html', icon: 'ti-tag', label: '팔기' },
  { key: 'my', href: 'my.html', icon: 'ti-receipt', label: '내 거래' },
];

const ADMIN_TABS = [
  { key: 'dashboard', href: 'index.html', icon: 'ti-layout-dashboard', label: '대시보드' },
  { key: 'intake', href: 'intake.html', icon: 'ti-package-import', label: '입고·기증' },
  { key: 'courses', href: 'courses.html', icon: 'ti-books', label: '과목' },
  { key: 'report', href: 'report.html', icon: 'ti-chart-bar', label: '리포트' },
];

function tabLinks(tabs, active) {
  return tabs.map((t) => {
    const on = t.key === active;
    return `<a href="${t.href}" class="${on ? 'on' : ''}"${on ? ' aria-current="page"' : ''}><i class="ti ${t.icon}" aria-hidden="true"></i>${t.label}</a>`;
  }).join('');
}

export function renderTabBar(active) {
  const nav = document.getElementById('tabbar');
  if (nav) {
    nav.setAttribute('aria-label', '주요 메뉴');
    nav.innerHTML = `<div class="tabbar-inner">${tabLinks(STUDENT_TABS, active)}</div>`;
  }
  showPendingToast();
}

export function renderAdminNav(active) {
  const nav = document.getElementById('tabbar');
  if (nav) {
    nav.classList.add('admin-nav');
    nav.setAttribute('aria-label', '운영자 메뉴');
    nav.innerHTML = `<div class="tabbar-inner">
      <div class="brand">책사이<span>운영자</span></div>
      ${tabLinks(ADMIN_TABS, active)}
      <a href="../index.html" class="side-only"><i class="ti ti-arrow-back-up" aria-hidden="true"></i>학생 화면</a>
    </div>`;
  }
  showPendingToast();
}

// ---------- 시트와 큰 화면 ----------

export function openSheet({ title, html, onOpen, onClose }) {
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  backdrop.innerHTML = `
    <div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-handle"></div>
      <div class="sheet-head"><h3>${esc(title)}</h3><button type="button" class="icon-btn" data-close aria-label="닫기"><i class="ti ti-x"></i></button></div>
      <div class="sheet-body">${html}</div>
    </div>`;
  const prevFocus = document.activeElement;
  document.body.append(backdrop);
  document.body.style.overflow = 'hidden';
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  function close() {
    backdrop.remove();
    document.body.style.overflow = '';
    document.removeEventListener('keydown', onKey);
    prevFocus?.focus?.();
    onClose?.();
  }
  document.addEventListener('keydown', onKey);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop || e.target.closest('[data-close]')) close();
  });
  const body = backdrop.querySelector('.sheet-body');
  backdrop.querySelector('[data-close]').focus();
  onOpen?.(body, close);
  return { body, close };
}

// 확인 시트. 누르면 true.
export function confirmSheet({ title, message, okText = '확인', cancelText = '닫기' }) {
  return new Promise((resolve) => {
    let answer = false;
    openSheet({
      title,
      html: `<p class="text-2 mt8">${message}</p>
        <div class="btn-row"><button type="button" class="btn btn-secondary" data-no>${esc(cancelText)}</button><button type="button" class="btn" data-yes>${esc(okText)}</button></div>`,
      onOpen(body, close) {
        body.querySelector('[data-yes]').addEventListener('click', () => { answer = true; close(); });
        body.querySelector('[data-no]').addEventListener('click', close);
      },
      onClose: () => resolve(answer),
    });
  });
}

// 학생회관에서 보여 주는 큰 화면
export function openBigView({ status, code, title, who }) {
  const el = document.createElement('div');
  el.className = 'bigview';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.innerHTML = `
    <div class="status">${esc(status)}</div>
    <div class="code">${esc(code)}</div>
    <div class="title">${esc(title)}</div>
    <div class="who">${esc(who)}</div>
    <button type="button" class="btn btn-white">닫기</button>`;
  document.body.append(el);
  const btn = el.querySelector('button');
  btn.focus();
  btn.addEventListener('click', () => el.remove());
}

export function openPhotoView(src) {
  const el = document.createElement('div');
  el.className = 'bigview plain';
  el.setAttribute('role', 'dialog');
  el.innerHTML = `<img class="photo" src="${esc(src)}" alt="책 사진"><button type="button" class="btn btn-white">닫기</button>`;
  document.body.append(el);
  el.addEventListener('click', () => el.remove());
}

// ---------- 사진 압축 ----------

export async function compressImage(file, maxBytes = PHOTO_MAX_BYTES) {
  if (!file?.type?.startsWith('image/')) {
    throw Object.assign(new Error('not image'), { userMessage: '이미지 파일만 올릴 수 있어요' });
  }
  const img = await loadImage(file);
  let maxSide = 1280;
  for (let round = 0; round < 6; round += 1) {
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.82, 0.7, 0.58, 0.46]) {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
      if (blob && blob.size <= maxBytes) {
        return { blob, size: blob.size, dataUrl: await blobToDataUrl(blob) };
      }
    }
    maxSide = Math.round(maxSide * 0.7);
  }
  throw Object.assign(new Error('compress failed'), { userMessage: '사진을 줄이지 못했어요. 다른 사진을 골라 주세요' });
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(Object.assign(new Error('image load failed'), { userMessage: '사진을 열지 못했어요' }));
    };
    img.src = url;
  });
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// 로그인 화면으로 보낸다. 돌아올 곳을 함께 넘긴다.
export function goLogin(nextPath = location.pathname.split('/').pop() + location.search) {
  location.href = `login.html?next=${encodeURIComponent(nextPath || 'index.html')}`;
}
