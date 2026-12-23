import { state } from './state.js';
import { savedDevice } from './store.js';

const toHex = (a) => Array.from(new Uint8Array(a), (n) => n.toString(16).padStart(2, '0')).join('');
const randomHex = (n) => toHex(crypto.getRandomValues(new Uint8Array(n)));
export const encodeUtf8 = (s) => new TextEncoder().encode(s);
export function deviceKey(op, id, key) {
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
export async function createDeviceKey() {
  const id = randomHex(16),
    secret = randomHex(32);
  const key = await crypto.subtle.importKey(
    'raw',
    encodeUtf8(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  await deviceKey('put', id, key);
  return { id, secret };
}
export async function signRequest(active, body) {
  if (!active.id17) return JSON.stringify({ ...body, token: active.token });
  const id = active.id17,
    k = await deviceKey('get', id);
  if (!k || savedDevice()?.id17 !== id) throw { code: 'login' };
  const ts = Date.now() + state.clockSkew,
    rand = randomHex(16),
    content = JSON.stringify({ ...body, owner17: active.sub });
  const mac = toHex(
    await crypto.subtle.sign('HMAC', k, encodeUtf8(['v17', id, ts, rand, content].join('\n'))),
  );
  return JSON.stringify({ device17: id, ts, rand, content, mac });
}
