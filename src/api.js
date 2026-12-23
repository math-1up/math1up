import { lock, showEntrance } from './access.js';
import { recoverStrip } from './bank-cache.js';
import { boot } from './boot.js';
import { config } from './config.js';
import { createDeviceKey, deviceKey, signRequest } from './device-key.js';
import { toast } from './dom.js';
import { updateAccountBar } from './nav.js';
import { forgetSession, isLoggedIn } from './session.js';
import { state } from './state.js';
import { DEVICE_KEY } from './store.js';
import { showStripProgress, stripFlights } from './strips.js';

// Retry reads only. A lost response to a submission must never create another attempt.
async function readWithRetry(url, opts, validate, session, cancel21) {
  for (let i = 0; ; i++) {
    if (cancel21?.aborted) throw { code: 'cancelled' };
    if (session && session !== state.session) throw { code: 'session' };
    // Only sprite reads supply a signal. Never re-send a submission, grade, or edit here.
    const flight = cancel21 && [...stripFlights].find((f) => f.signal === cancel21);
    if (cancel21 && !flight) throw { code: 'cancelled' };
    if (flight && i && state.vault) {
      await Promise.allSettled(flight.jobs.map(([id, v]) => recoverStrip(id, v)));
      if (cancel21.aborted) throw { code: 'cancelled' };
    }
    if (flight && i && !showStripProgress(flight, '문항을 다시 불러오고 있어요…'))
      throw { code: 'cancelled' };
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
      if (session && session !== state.session) throw { code: 'session' };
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
export async function callServer(body, keep, cancel21) {
  if (!isLoggedIn()) throw { code: 'login' };
  const active = state.session;
  let enroll = null,
    linked = false;
  const remember = body.act === 'start16' && !active.id17 && active.remember17;
  if (remember)
    try {
      enroll = await createDeviceKey();
    } catch {}
  const req = enroll ? { ...body, enroll17: enroll } : body;
  const check = (j) => {
    if (active !== state.session) throw { code: 'session' };
    if (!j?.ok) throw { code: j?.err || 'server', now: j?.now };
    return j;
  };
  const send = async () => {
    const payload = await signRequest(active, req);
    if (active !== state.session && !keep) throw { code: 'session' };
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
      return readWithRetry(config.gas, opts, check, active, cancel21);
    const controller = new AbortController(),
      timer = setTimeout(() => controller.abort(), 60000);
    try {
      return check(await (await fetch(config.gas, { ...opts, signal: controller.signal })).json());
    } finally {
      clearTimeout(timer);
    }
  };
  try {
    let j;
    try {
      j = await send();
    } catch (e) {
      if (active !== state.session || e?.code !== 'clock17' || !Number.isSafeInteger(e.now)) throw e;
      state.clockSkew = e.now - Date.now();
      j = await send();
    }
    if (remember && active === state.session && (j.allowed || j.rooms?.length)) {
      if (enroll && j.linked17)
        try {
          const entry = { id17: enroll.id, sub: active.sub, email: active.email, name: active.name };
          localStorage.setItem(DEVICE_KEY, JSON.stringify(entry));
          Object.assign(active, entry);
          delete active.token;
          linked = true;
          sessionStorage.removeItem('gb.gt');
          updateAccountBar();
        } catch {}
      if (!linked) {
        active.remember17 = false;
        toast(
          '로그인 유지에 실패했어요. 기기 저장 공간이나 등록 기기 수를 확인하세요. 이 탭에서는 계속 이용할 수 있어요.',
        );
      }
    }
    if (j.previews23 === true && active === state.session) state.hasPreviews = true;
    return j;
  } catch (e) {
    if (active === state.session && e?.code === 'login') {
      forgetSession(active);
      lock();
      state.roomsLoaded = false;
      state.rooms = [];
      state.isTeacher = state.isAdmin = false;
      state.session = null;
      showEntrance();
    } else if (active === state.session && state.allowed && e?.code === 'approval_required') {
      lock();
      state.roomsLoaded = false;
      state.rooms = [];
      state.isTeacher = state.isAdmin = false;
      if (!state.booting) boot();
      showEntrance();
    }
    throw e;
  } finally {
    if (enroll && !linked) deviceKey('delete', enroll.id).catch(() => {});
  }
}
