import { toast } from './dom.js';

// Each login uses its own local records. Never upload guest or legacy records.
export function accountKey(session) {
  return session?.sub
    ? 'gb.u.' + session.sub + '.'
    : session?.email
      ? 'gb.mail.' + session.email + '.'
      : 'gb.guest.';
}
export const DEVICE_KEY = 'math1up.device.v17';
export function savedDevice() {
  try {
    const r = JSON.parse(localStorage.getItem(DEVICE_KEY) || 'null');
    if (/^[a-f0-9]{32}$/.test(r?.id17) && r?.sub && r.email)
      return { sub: r.sub, id17: r.id17, email: r.email, name: r.name || r.email };
  } catch {}
  return null;
}
export function initialSession() {
  try {
    const t = JSON.parse(sessionStorage.getItem('gb.gt') || 'null');
    if (t?.sub && t.exp * 1000 > Date.now() + 60000) return t;
  } catch {}
  return savedDevice();
}
export const profileKey = accountKey(window.GB_CFG?.site === location.host ? initialSession() : null);
export const store = {
  get(k, d) {
    try {
      return JSON.parse(localStorage.getItem(profileKey + k) ?? 'null') ?? d;
    } catch {
      return d;
    }
  },
  // Whether a value is saved, without parsing it.
  has(k) {
    try {
      return (localStorage.getItem(profileKey + k) ?? 'null') !== 'null';
    } catch {
      return false;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(profileKey + k, JSON.stringify(v));
      return true;
    } catch {
      toast('저장 공간이 부족하거나 차단됐어요. 내 리포트에서 기록을 백업하세요.');
      return false;
    }
  },
};
