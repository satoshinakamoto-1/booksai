import { getCurrentUser, sendMagicLink, openMockMagicLink, saveProfile, signOut } from '../api.js';
import { esc, showError, flashToast, formatPhoneInput } from '../ui.js';
import { SCHOOL_EMAIL_DOMAIN } from '../config.js';

const $ = (id) => document.getElementById(id);
const cta = $('cta');
const ctaBtn = $('cta-btn');
const steps = ['email', 'sent', 'profile', 'already'];

// 돌아갈 곳은 같은 사이트 안의 상대 경로만 받는다.
const rawNext = new URLSearchParams(location.search).get('next') || 'index.html';
const next = /^[a-z]+\.html(\?[^\s]*)?$/i.test(rawNext) ? rawNext : 'index.html';

let ctaAction = null;
ctaBtn.addEventListener('click', () => ctaAction?.());

function show(step, { ctaText = null, onCta = null } = {}) {
  steps.forEach((s) => { $(`step-${s}`).hidden = s !== step; });
  cta.hidden = !ctaText;
  ctaBtn.textContent = ctaText || '';
  ctaBtn.disabled = false;
  ctaAction = onCta;
}

init();

async function init() {
  $('email').placeholder = `학번@${SCHOOL_EMAIL_DOMAIN}`;
  $('email-help').textContent = `@${SCHOOL_EMAIL_DOMAIN} 학교 메일만 쓸 수 있어요`;
  $('demo-accounts').innerHTML = `시연 계정: <b>haneul@${esc(SCHOOL_EMAIL_DOMAIN)}</b>(구매자), <b>seoyeon@${esc(SCHOOL_EMAIL_DOMAIN)}</b>(판매자). 다른 주소는 새 프로필을 만들어요.`;
  const user = await getCurrentUser();
  if (user) {
    $('already-name').textContent = `${user.name}님`;
    show('already');
    return;
  }
  showEmail();
}

$('switch').addEventListener('click', async () => {
  await signOut();
  showEmail();
});

function showEmail() {
  show('email', { ctaText: '로그인 링크 받기', onCta: submitEmail });
  $('email').focus();
}

$('email-form').addEventListener('submit', (e) => {
  e.preventDefault();
  submitEmail();
});

async function submitEmail() {
  const help = $('email-help');
  ctaBtn.disabled = true;
  try {
    const { email } = await sendMagicLink($('email').value);
    $('email').classList.remove('invalid');
    $('sent-to').textContent = `${email}로 보낸 링크를 눌러 주세요`;
    show('sent');
  } catch (err) {
    console.error(err);
    $('email').classList.add('invalid');
    help.className = 'help warn';
    help.textContent = err.userMessage || '메일을 보내지 못했어요';
    ctaBtn.disabled = false;
  }
}

$('resend').addEventListener('click', showEmail);

$('open-link').addEventListener('click', async () => {
  try {
    const res = await openMockMagicLink();
    if (res.needsProfile) {
      show('profile', { ctaText: '시작하기', onCta: submitProfile });
      $('name').focus();
    } else {
      flashToast(`반가워요, ${res.user.name}님`);
      location.href = next;
    }
  } catch (err) {
    showError(err);
  }
});

$('phone').addEventListener('input', (e) => {
  e.target.value = formatPhoneInput(e.target.value);
});
$('student-no').addEventListener('input', (e) => {
  e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10);
});
$('profile-form').addEventListener('submit', (e) => {
  e.preventDefault();
  submitProfile();
});

async function submitProfile() {
  ctaBtn.disabled = true;
  try {
    const profile = await saveProfile({
      name: $('name').value,
      studentNo: $('student-no').value,
      dept: $('dept').value,
      phone: $('phone').value,
      phoneConsent: $('consent').checked,
    });
    flashToast(`반가워요, ${profile.name}님`);
    location.href = next;
  } catch (err) {
    showError(err, '프로필을 저장하지 못했어요');
    ctaBtn.disabled = false;
  }
}
