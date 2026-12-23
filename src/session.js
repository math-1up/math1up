import { lock } from './access.js';
import { workerRegistration } from './alerts.js';
import { eraseBank } from './bank-cache.js';
import { boot } from './boot.js';
import { config, online } from './config.js';
import { deviceKey, signRequest } from './device-key.js';
import { $, esc, toast } from './dom.js';
import { filters } from './filters.js';
import { answerTimer, flushAnswers } from './grading-queue.js';
import { updateAccountBar } from './nav.js';
import { leaveNote } from './notes.js';
import { saveDraft } from './paper-edit.js';
import { route } from './router.js';
import { state } from './state.js';
import { accountKey, DEVICE_KEY, profileKey, savedDevice } from './store.js';
import { syncTimer } from './study-sync.js';

export const isLoggedIn = () =>
  !!(state.session && (state.session.id17 || state.session.exp * 1000 > Date.now() + 30000));
let loggingOut = false;
export function forgetSession(active) {
  try {
    sessionStorage.removeItem('gb.gt');
  } catch {}
  if (!active?.id17) return Promise.resolve();
  eraseBank(active.id17);
  try {
    if (savedDevice()?.id17 === active.id17) localStorage.removeItem(DEVICE_KEY);
  } catch {}
  return deviceKey('delete', active.id17).catch(() => {});
}
export function devicePanel() {
  return (
    '<div class="devices17"><span>' +
    (state.session?.id17
      ? '이 브라우저에서 로그인 유지 중'
      : state.session?.remember17
        ? '로그인 유지 준비 중'
        : '이 탭에서만 로그인 중') +
    '</span><button type="button" id="forget17" class="lnk">모든 개인 기기에서 로그아웃</button></div>'
  );
}
export async function logout(all = false) {
  all = all === true;
  if (
    loggingOut ||
    !leaveNote() ||
    (all && !confirm('이 계정으로 로그인을 유지한 모든 브라우저의 연결을 끊을까요?'))
  )
    return;
  loggingOut = true;
  if (state.session?.id17 && localStorage.getItem('push27') === state.session.id17) {
    localStorage.removeItem('push27');
    workerRegistration?.pushManager
      ?.getSubscription()
      .then((sub) => sub?.unsubscribe())
      .catch(() => {});
  }
  const active = state.session;
  saveDraft();
  clearTimeout(answerTimer);
  clearTimeout(syncTimer);
  const pending = isLoggedIn() && !state.isTeacher ? flushAnswers(true) : Promise.resolve();
  const revoke =
    active && (active.id17 || all)
      ? signRequest(active, { act: 'end17', all }).catch(() => null)
      : Promise.resolve(null);
  lock();
  state.session = null;
  updateAccountBar();
  $('#main').textContent = '로그아웃 중입니다…';
  try {
    google.accounts.id.disableAutoSelect();
  } catch {}
  const payload = await revoke;
  const cleared = forgetSession(active);
  await Promise.race([pending, new Promise((r) => setTimeout(r, 1300))]);
  let ok = false;
  try {
    if (payload) {
      const f = fetch(config.gas, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: payload,
        keepalive: true,
      });
      if (all)
        ok = (await (await Promise.race([f, new Promise((_, reject) => setTimeout(reject, 16000))])).json())
          .ok;
      else await Promise.race([f, new Promise((r) => setTimeout(r, 1900))]);
    }
  } catch {}
  await cleared;
  if (all && !ok)
    alert(
      '이 브라우저에서는 로그아웃했어요. 다른 기기의 연결 해제는 확인되지 않아 다시 로그인해 시도해 주세요.',
    );
  location.reload();
}
function onCredential(r) {
  try {
    const b = r.credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const pl = JSON.parse(decodeURIComponent(escape(atob(b + '==='.slice((b.length + 3) % 4)))));
    saveDraft();
    state.session = {
      remember17: !!$('#remember17')?.checked,
      sub: pl.sub,
      token: r.credential,
      email: pl.email,
      name: pl.name || pl.email,
      exp: pl.exp,
    };
    sessionStorage.setItem('gb.gt', JSON.stringify(state.session));
    if (location.hash === '#login') history.replaceState(null, '', '#home');
    if (accountKey(state.session) !== profileKey) {
      location.reload();
      return;
    }
  } catch (e) {
    state.session = null;
    toast('로그인 정보를 저장할 수 없어요. 브라우저 설정을 확인하세요.');
    return;
  }
  renderLoginButtons();
  state.notes = null;
  filters.stu = '';
  if (!$('#pname').value && state.session) $('#pname').value = state.session.name;
  boot();
  if (['#notes', '#home'].includes(location.hash)) route(true);
  if ($('#pad').classList.contains('on')) $('#pmsg').textContent = '로그인했어요. 이제 제출할 수 있어요.';
}
export function renderLoginButtons() {
  updateAccountBar();
  document.querySelectorAll('.gbtn').forEach((el) => {
    if (isLoggedIn()) {
      el.innerHTML =
        esc(state.session.email) + ' <button type="button" class="gout" data-logout>로그아웃</button>';
      el.className = 'gbtn area';
      return;
    }
    el.textContent = '';
    el.className = 'gbtn';
    if (window.google?.accounts?.id)
      google.accounts.id.renderButton(el, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'signin_with',
        locale: 'ko',
      });
  });
}

export function initSession() {
  window.addEventListener('storage', (e) => {
    if (!online || loggingOut || (e.key !== DEVICE_KEY && e.key !== null)) return;
    if (
      (state.session?.id17 && savedDevice()?.id17 !== state.session.id17) ||
      (!state.session && savedDevice())
    ) {
      lock();
      location.reload();
    }
  });
  document.addEventListener('click', (e) => {
    if (e.target.id === 'forget17') logout(true);
  });
  if (online) {
    const sc = document.createElement('script');
    sc.src = 'https://accounts.google.com/gsi/client';
    sc.async = true;
    sc.onerror = () => {
      if (!isLoggedIn() && $('.entry15 .gbtn'))
        $('.entry15 .gbtn').innerHTML =
          '<button id="reload15" class="btn">Google 로그인 다시 불러오기</button>';
    };
    sc.onload = () => {
      google.accounts.id.initialize({
        client_id: config.clientId,
        callback: onCredential,
        auto_select: false,
      });
      renderLoginButtons();
    };
    if (isLoggedIn())
      queueMicrotask(() => {
        if (!state.booted) boot();
      });
    if (!isLoggedIn()) document.head.appendChild(sc);
    else
      window.addEventListener(
        'load',
        () => {
          if (!sc.isConnected) document.head.appendChild(sc);
        },
        { once: true },
      );
    document.querySelectorAll('[data-notes-nav]').forEach((a) => (a.textContent = '풀이노트'));
  }
}
