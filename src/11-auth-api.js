/* ---------- 구글 계정 제출 (GitHub Pages 등 외부 주소에서) ---------- */
const GC = window.GB_CFG || {},
  GSITEBAD = !!(GC.site && GC.site !== location.host),
  GMODE = !!(GC.gas && GC.clientId && GC.site === location.host) && !GSITEBAD;
let GT = GMODE ? initial17() : null;
const gLive = () => !!(GT && (GT.id17 || GT.exp * 1000 > Date.now() + 30000));
let skew17 = 0,
  ending17 = false;
const hex17 = (a) => Array.from(new Uint8Array(a), (n) => n.toString(16).padStart(2, '0')).join('');
const random17 = (n) => hex17(crypto.getRandomValues(new Uint8Array(n)));
const utf17 = (s) => new TextEncoder().encode(s);
function key17(op, id, key) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('math1up-device', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('keys');
    open.onerror = open.onblocked = () => reject(Error('storage'));
    open.onsuccess = () => {
      const db = open.result;
      try {
        const tx = db.transaction('keys', op === 'get' ? 'readonly' : 'readwrite'),
          store = tx.objectStore('keys');
        const req = op === 'put' ? store.put(key, id) : store[op](id);
        tx.oncomplete = () => resolve(req.result);
        tx.onabort = tx.onerror = () => reject(Error('storage'));
      } catch (e) {
        reject(e);
      } finally {
        db.close();
      }
    };
  });
}
async function prepare17() {
  const id = random17(16),
    secret = random17(32);
  const key = await crypto.subtle.importKey('raw', utf17(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ]);
  await key17('put', id, key);
  return { id, secret };
}
function purge17(active) {
  try {
    sessionStorage.removeItem('gb.gt');
  } catch {}
  if (!active?.id17) return Promise.resolve();
  eraseBank23(active.id17);
  try {
    if (resident17()?.id17 === active.id17) localStorage.removeItem(marker17);
  } catch {}
  return key17('delete', active.id17).catch(() => {});
}
async function signed17(active, body) {
  if (!active.id17) return JSON.stringify({ ...body, token: active.token });
  const id = active.id17,
    k = await key17('get', id);
  if (!k || resident17()?.id17 !== id) throw { code: 'login' };
  const ts = Date.now() + skew17,
    rand = random17(16),
    content = JSON.stringify({ ...body, owner17: active.sub });
  const mac = hex17(await crypto.subtle.sign('HMAC', k, utf17(['v17', id, ts, rand, content].join('\n'))));
  return JSON.stringify({ device17: id, ts, rand, content, mac });
}
function devicePanel17() {
  return (
    '<div class="devices17"><span>' +
    (GT?.id17
      ? '이 브라우저에서 로그인 유지 중'
      : GT?.remember17
        ? '로그인 유지 준비 중'
        : '이 탭에서만 로그인 중') +
    '</span><button type="button" id="forget17" class="lnk">모든 개인 기기에서 로그아웃</button></div>'
  );
}
window.addEventListener('storage', (e) => {
  if (!GMODE || ending17 || (e.key !== marker17 && e.key !== null)) return;
  if ((GT?.id17 && resident17()?.id17 !== GT.id17) || (!GT && resident17())) {
    lock15();
    location.reload();
  }
});
document.addEventListener('click', (e) => {
  if (e.target.id === 'forget17') gOut(true);
});
async function gOut(all = false) {
  all = all === true;
  if (
    ending17 ||
    !leave9() ||
    (all && !confirm('이 계정으로 로그인을 유지한 모든 브라우저의 연결을 끊을까요?'))
  )
    return;
  ending17 = true;
  if (GT?.id17 && localStorage.getItem('push27') === GT.id17) {
    localStorage.removeItem('push27');
    reg27?.pushManager
      ?.getSubscription()
      .then((sub) => sub?.unsubscribe())
      .catch(() => {});
  }
  const active = GT;
  saveDraft();
  clearTimeout(AQT);
  clearTimeout(cloudTimer);
  const pending = gLive() && !OWNER ? flushAns(true) : Promise.resolve();
  const revoke =
    active && (active.id17 || all)
      ? signed17(active, { act: 'end17', all }).catch(() => null)
      : Promise.resolve(null);
  lock15();
  GT = null;
  accountBar();
  $('#main').textContent = '로그아웃 중입니다…';
  try {
    google.accounts.id.disableAutoSelect();
  } catch {}
  const payload = await revoke;
  const cleared = purge17(active);
  await Promise.race([pending, new Promise((r) => setTimeout(r, 1300))]);
  let ok = false;
  try {
    if (payload) {
      const f = fetch(GC.gas, {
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

function onCred(r) {
  try {
    const b = r.credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const pl = JSON.parse(decodeURIComponent(escape(atob(b + '==='.slice((b.length + 3) % 4)))));
    saveDraft();
    GT = {
      remember17: !!$('#remember17')?.checked,
      sub: pl.sub,
      token: r.credential,
      email: pl.email,
      name: pl.name || pl.email,
      exp: pl.exp,
    };
    sessionStorage.setItem('gb.gt', JSON.stringify(GT));
    if (location.hash === '#login') history.replaceState(null, '', '#home');
    if (accountKey(GT) !== profileKey) {
      location.reload();
      return;
    }
  } catch (e) {
    GT = null;
    toast('로그인 정보를 저장할 수 없어요. 브라우저 설정을 확인하세요.');
    return;
  }
  gBtns();
  NOTES = null;
  F.stu = '';
  if (!$('#pname').value && GT) $('#pname').value = GT.name;
  gBoot();
  if (['#notes', '#home'].includes(location.hash)) route(true);
  if ($('#pad').classList.contains('on')) $('#pmsg').textContent = '로그인했어요. 이제 제출할 수 있어요.';
}
function gBtns() {
  accountBar();
  document.querySelectorAll('.gbtn').forEach((el) => {
    if (gLive()) {
      el.innerHTML = esc(GT.email) + ' <button type="button" class="gout" onclick="gOut()">로그아웃</button>';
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
window.gOut = gOut;

if (GMODE) {
  const sc = document.createElement('script');
  sc.src = 'https://accounts.google.com/gsi/client';
  sc.async = true;
  sc.onerror = () => {
    if (!gLive() && $('.entry15 .gbtn'))
      $('.entry15 .gbtn').innerHTML =
        '<button id="reload15" class="btn">Google 로그인 다시 불러오기</button>';
  };
  sc.onload = () => {
    google.accounts.id.initialize({ client_id: GC.clientId, callback: onCred, auto_select: false });
    gBtns();
  };
  if (gLive())
    queueMicrotask(() => {
      if (!BOOTED) gBoot();
    });
  if (!gLive()) document.head.appendChild(sc);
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
// Retry reads only. A lost response to a submission must never create another attempt.
async function read11(url, opts, validate, session, cancel21) {
  for (let i = 0; ; i++) {
    if (cancel21?.aborted) throw { code: 'cancelled' };
    if (session && session !== GT) throw { code: 'session' };
    // Only sprite reads supply a signal. Never re-send a submission, grade, or edit here.
    const flight = cancel21 && [...flights21].find((f) => f.signal === cancel21);
    if (cancel21 && !flight) throw { code: 'cancelled' };
    if (flight && i && vault23) {
      await Promise.allSettled(flight.jobs.map(([id, v]) => recover24(id, v)));
      if (cancel21.aborted) throw { code: 'cancelled' };
    }
    if (flight && i && !progress22(flight, '문항을 다시 불러오고 있어요…')) throw { code: 'cancelled' };
    // A cold pair of Drive packs can finish after 20s. Do not abort a healthy read at 8s.
    const limit = flight ? 28000 : 25000;
    const controller = new AbortController(),
      timer = setTimeout(() => controller.abort(), limit);
    const abort21 = () => controller.abort();
    cancel21?.addEventListener('abort', abort21, { once: true });
    try {
      const r = await fetch(url, { ...opts, signal: controller.signal });
      if (!r.ok) throw { code: [408, 429].includes(r.status) || r.status >= 500 ? 'server' : 'http' };
      const j = await r.json();
      if (session && session !== GT) throw { code: 'session' };
      return validate(j);
    } catch (e) {
      if (
        cancel21?.aborted ||
        i >= (flight ? 1 : 2) ||
        !(
          e instanceof TypeError ||
          e instanceof SyntaxError ||
          e?.name === 'AbortError' ||
          e?.code === 'server'
        )
      )
        throw e;
    } finally {
      clearTimeout(timer);
      cancel21?.removeEventListener('abort', abort21);
    }
    await new Promise((resolve) => setTimeout(resolve, (i + 1) * 850 + Math.random() * 450));
  }
}
async function gcall(body, keep, cancel21) {
  if (!gLive()) throw { code: 'login' };
  const active = GT;
  let enroll = null,
    linked = false;
  const remember = body.act === 'start16' && !active.id17 && active.remember17;
  if (remember)
    try {
      enroll = await prepare17();
    } catch {}
  const req = enroll ? { ...body, enroll17: enroll } : body;
  const check = (j) => {
    if (active !== GT) throw { code: 'session' };
    if (!j?.ok) throw { code: j?.err || 'server', now: j?.now };
    return j;
  };
  const send = async () => {
    const payload = await signed17(active, req);
    if (active !== GT && !keep) throw { code: 'session' };
    const opts = {
      method: 'POST',
      keepalive: !!keep,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: payload,
    };
    if (
      [
        'thumbs23',
        'start16',
        'catalog15',
        'variants15',
        'sprites15',
        'access15',
        'boot',
        'notes',
        'log',
        'pre8',
        'coach9',
        'conversation10',
        'tasks',
        'img',
        'shared',
      ].includes(body.act)
    )
      return read11(GC.gas, opts, check, active, cancel21);
    const controller = new AbortController(),
      timer = setTimeout(() => controller.abort(), 60000);
    try {
      return check(await (await fetch(GC.gas, { ...opts, signal: controller.signal })).json());
    } finally {
      clearTimeout(timer);
    }
  };
  try {
    let j;
    try {
      j = await send();
    } catch (e) {
      if (active !== GT || e?.code !== 'clock17' || !Number.isSafeInteger(e.now)) throw e;
      skew17 = e.now - Date.now();
      j = await send();
    }
    if (remember && active === GT && (j.allowed || j.rooms?.length)) {
      if (enroll && j.linked17)
        try {
          const entry = { id17: enroll.id, sub: active.sub, email: active.email, name: active.name };
          localStorage.setItem(marker17, JSON.stringify(entry));
          Object.assign(active, entry);
          delete active.token;
          linked = true;
          sessionStorage.removeItem('gb.gt');
          accountBar();
        } catch {}
      if (!linked) {
        active.remember17 = false;
        toast(
          '로그인 유지에 실패했어요. 기기 저장 공간이나 등록 기기 수를 확인하세요. 이 탭에서는 계속 이용할 수 있어요.',
        );
      }
    }
    if (j.previews23 === true && active === GT) previewMode23 = true;
    return j;
  } catch (e) {
    if (active === GT && e?.code === 'login') {
      purge17(active);
      lock15();
      roomReady = false;
      ROOMS = [];
      OWNER = ADMIN6 = false;
      GT = null;
      entrance15();
    } else if (active === GT && allowed15 && e?.code === 'approval_required') {
      lock15();
      roomReady = false;
      ROOMS = [];
      OWNER = ADMIN6 = false;
      if (!BOOTING) gBoot();
      entrance15();
    }
    throw e;
  } finally {
    if (enroll && !linked) key17('delete', enroll.id).catch(() => {});
  }
}

let GTEACH = false;
