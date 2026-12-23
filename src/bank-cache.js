import { canStudy } from './access.js';
import { callServer } from './api.js';
import { roomSignature } from './classes.js';
import { encodeUtf8 } from './device-key.js';
import { state } from './state.js';
import { cacheStrip, showStrip, stripCache, stripQueue } from './strips.js';

let databaseReady = null;
function openDatabase() {
  if (databaseReady) return databaseReady;
  return (databaseReady = new Promise((resolve) => {
    let request;
    const finish = (v) => {
      clearTimeout(timer);
      resolve(v);
    };
    const timer = setTimeout(() => finish(null), 700);
    try {
      request = indexedDB.open('math1up-bank-v23', 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore('files', { keyPath: 'id' }).createIndex('time', 'at');
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          databaseReady = null;
        };
        finish(db);
      };
      request.onerror = request.onblocked = () => finish(null);
    } catch {
      finish(null);
    }
  }));
}
async function readEntry(id) {
  try {
    const db = await openDatabase();
    if (!db) return null;
    return await new Promise((resolve) => {
      const t = setTimeout(() => resolve(null), 650),
        r = db.transaction('files').objectStore('files').get(id);
      r.onsuccess = () => {
        clearTimeout(t);
        resolve(r.result);
      };
      r.onerror = () => {
        clearTimeout(t);
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}
export async function eraseBank(id) {
  try {
    const db = await openDatabase();
    if (!db || !id) return;
    db.transaction('files', 'readwrite')
      .objectStore('files')
      .delete(IDBKeyRange.bound(id + '/', id + '/\uffff'));
  } catch {}
}
function cipherParams(v, id, iv) {
  return { name: 'AES-GCM', iv, additionalData: encodeUtf8(JSON.stringify([location.origin, id, v.tag])) };
}
async function storeEntry(v, name, text) {
  if (!v || state.vault !== v || !text) return;
  try {
    const id = v.id + '/' + name,
      iv = crypto.getRandomValues(new Uint8Array(12));
    const bytes = await crypto.subtle.encrypt(cipherParams(v, id, iv), v.key, encodeUtf8(text));
    const db = await openDatabase();
    if (!db || state.vault !== v || v.epoch !== state.accessEpoch) return;
    const st = db.transaction('files', 'readwrite').objectStore('files');
    if (name !== 'bank') st.transaction.oncomplete = announceEntry;
    st.put({ id, at: Date.now(), tag: v.tag, iv, bytes });
    const count = st.count();
    count.onsuccess = () => {
      let excess = count.result - 120;
      if (excess <= 0) return;
      const old = st.index('time').openKeyCursor();
      old.onsuccess = () => {
        const c = old.result;
        if (!c || excess <= 0) return;
        if (!String(c.primaryKey).endsWith('/bank')) {
          st.delete(c.primaryKey);
          excess--;
        }
        c.continue();
      };
    };
  } catch {}
}
async function decryptEntry(v, name, entry) {
  try {
    const id = v.id + '/' + name;
    if (
      !entry ||
      entry.id !== id ||
      entry.tag !== v.tag ||
      state.vault !== v ||
      v.epoch !== state.accessEpoch
    )
      return '';
    const raw = await crypto.subtle.decrypt(cipherParams(v, id, entry.iv), v.key, entry.bytes);
    return state.vault === v && v.epoch === state.accessEpoch ? new TextDecoder().decode(raw) : '';
  } catch {
    return '';
  }
}
export async function requestStart(opts) {
  const active = state.session,
    epoch = state.accessEpoch,
    id = active?.id17;
  let enabled = false;
  try {
    enabled = !!(id && opts.zip && window.crypto?.subtle && window.indexedDB);
  } catch {}
  const record = enabled ? await readEntry(id + '/bank') : null;
  if (active !== state.session || epoch !== state.accessEpoch) throw { code: 'session' };
  const j = await callServer({ ...opts, cache23: enabled, known23: record?.tag || '' });
  if (active !== state.session || epoch !== state.accessEpoch) throw { code: 'session' };
  if (j.allowed !== true) return j;
  if (enabled && j.vault23?.key && j.vault23.tag) {
    try {
      const raw = Uint8Array.from(atob(j.vault23.key), (x) => x.charCodeAt(0));
      const key = await crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, [
        'encrypt',
        'decrypt',
      ]);
      if (active !== state.session || epoch !== state.accessEpoch) throw { code: 'session' };
      const v = (state.vault = { id, epoch, tag: j.vault23.tag, key });
      if (j.same23) j.zip = await decryptEntry(v, 'bank', record);
      else if (j.zip) storeEntry(v, 'bank', j.zip);
    } catch (e) {
      if (e?.code === 'session') throw e;
    }
  }
  delete j.vault23;
  if (j.same23 && !j.zip) {
    if (active !== state.session || epoch !== state.accessEpoch) throw { code: 'session' };
    const r = await callServer({ act: 'start16', zip: true, stu: opts.stu });
    if (
      !r.allowed ||
      r.teacher !== j.teacher ||
      r.admin !== j.admin ||
      roomSignature(r.rooms) !== roomSignature(j.rooms)
    )
      throw { code: 'approval_required' };
    j.zip = r.zip;
    j.data = r.data;
    if (active === state.session && epoch === state.accessEpoch && j.zip)
      storeEntry(state.vault, 'bank', j.zip);
  }
  return j;
}
// Other tabs notify about a completed write, never send a key or question.
let updateChannel = null;
let scanPending = false;
function announceEntry() {
  try {
    updateChannel?.postMessage('ready');
  } catch {}
}
export function scanBank() {
  if (!state.vault || scanPending || !canStudy() || Date.now() - state.accessCheckedAt > 90000) return;
  scanPending = true;
  setTimeout(() => {
    scanPending = false;
    if (!state.vault || !canStudy() || Date.now() - state.accessCheckedAt > 90000) return;
    for (const [id, v] of stripQueue) if (v.flight) recoverStrip(id, v);
    for (const btn of document.querySelectorAll('.sp[data-u] [data-again15]')) {
      const el = btn.parentElement;
      if (el.isConnected) recoverStrip(Number(el.dataset.u), null, btn);
    }
  }, 85);
}
export async function recoverStrip(id, item, btn = null) {
  const v = state.vault;
  if (!v || !canStudy() || Date.now() - state.accessCheckedAt > 90000) return false;
  const data = await decryptEntry(v, String(id), await readEntry(v.id + '/' + id));
  if (!data || !canStudy() || v !== state.vault || v.epoch !== state.accessEpoch) return false;
  if (item && stripQueue.get(id) !== item) return false;
  if (btn && !btn.isConnected) return false;
  const url = stripCache.get(id) || 'data:image/webp;base64,' + data;
  if (!stripCache.has(id)) cacheStrip(id, url);
  if (item) {
    const f = item.flight;
    stripQueue.delete(id);
    item.resolve(url);
    if (f && !f.jobs.some(([k, job]) => stripQueue.get(k) === job)) f.abort();
  }
  if (btn) showStrip(btn.parentElement);
  return true;
}
export async function fetchStrips(ids, signal) {
  const v = state.vault,
    epoch = state.accessEpoch;
  const j = await callServer({ act: 'sprites15', ids }, false, signal);
  if (epoch !== state.accessEpoch || signal.aborted || !canStudy()) return {};
  if (v && v === state.vault)
    for (const id of ids) if (j.images?.[id]) storeEntry(v, String(id), j.images[id]);
  return j.images || {};
}

export function initBankCache() {
  try {
    updateChannel = new BroadcastChannel('math1up-bank-ready-24');
    updateChannel.onmessage = () => scanBank();
  } catch {}
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) scanBank();
    });
    window.addEventListener('online', scanBank);
  }
}
