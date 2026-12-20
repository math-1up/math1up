// Only keep private images in this approved session. One flight per strip.
// Encrypted bank only. Never persist key material, note previews, or permissions here.
let vault23 = null,
  db23 = null;
function database23() {
  if (db23) return db23;
  return (db23 = new Promise((resolve) => {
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
          db23 = null;
        };
        finish(db);
      };
      request.onerror = request.onblocked = () => finish(null);
    } catch {
      finish(null);
    }
  }));
}
async function readBank23(id) {
  try {
    const db = await database23();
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
async function eraseBank23(id) {
  try {
    const db = await database23();
    if (!db || !id) return;
    db.transaction('files', 'readwrite')
      .objectStore('files')
      .delete(IDBKeyRange.bound(id + '/', id + '/\uffff'));
  } catch {}
}
function params23(v, id, iv) {
  return { name: 'AES-GCM', iv, additionalData: utf17(JSON.stringify([location.origin, id, v.tag])) };
}
async function storeBank23(v, name, text) {
  if (!v || vault23 !== v || !text) return;
  try {
    const id = v.id + '/' + name,
      iv = crypto.getRandomValues(new Uint8Array(12));
    const bytes = await crypto.subtle.encrypt(params23(v, id, iv), v.key, utf17(text));
    const db = await database23();
    if (!db || vault23 !== v || v.epoch !== epoch15) return;
    const st = db.transaction('files', 'readwrite').objectStore('files');
    if (name !== 'bank') st.transaction.oncomplete = signal24;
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
async function unwrap23(v, name, entry) {
  try {
    const id = v.id + '/' + name;
    if (!entry || entry.id !== id || entry.tag !== v.tag || vault23 !== v || v.epoch !== epoch15) return '';
    const raw = await crypto.subtle.decrypt(params23(v, id, entry.iv), v.key, entry.bytes);
    return vault23 === v && v.epoch === epoch15 ? new TextDecoder().decode(raw) : '';
  } catch {
    return '';
  }
}
async function start23(opts) {
  const active = GT,
    epoch = epoch15,
    id = active?.id17;
  let enabled = false;
  try {
    enabled = !!(id && opts.zip && window.crypto?.subtle && window.indexedDB);
  } catch {}
  const record = enabled ? await readBank23(id + '/bank') : null;
  if (active !== GT || epoch !== epoch15) throw { code: 'session' };
  const j = await gcall({ ...opts, cache23: enabled, known23: record?.tag || '' });
  if (active !== GT || epoch !== epoch15) throw { code: 'session' };
  if (j.allowed !== true) return j;
  if (enabled && j.vault23?.key && j.vault23.tag) {
    try {
      const raw = Uint8Array.from(atob(j.vault23.key), (x) => x.charCodeAt(0));
      const key = await crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, [
        'encrypt',
        'decrypt',
      ]);
      if (active !== GT || epoch !== epoch15) throw { code: 'session' };
      const v = (vault23 = { id, epoch, tag: j.vault23.tag, key });
      if (j.same23) j.zip = await unwrap23(v, 'bank', record);
      else if (j.zip) storeBank23(v, 'bank', j.zip);
    } catch (e) {
      if (e?.code === 'session') throw e;
    }
  }
  delete j.vault23;
  if (j.same23 && !j.zip) {
    if (active !== GT || epoch !== epoch15) throw { code: 'session' };
    const r = await gcall({ act: 'start16', zip: true, stu: opts.stu });
    if (
      !r.allowed ||
      r.teacher !== j.teacher ||
      r.admin !== j.admin ||
      roomSig17(r.rooms) !== roomSig17(j.rooms)
    )
      throw { code: 'approval_required' };
    j.zip = r.zip;
    j.data = r.data;
    if (active === GT && epoch === epoch15 && j.zip) storeBank23(vault23, 'bank', j.zip);
  }
  return j;
}
// Other tabs notify about a completed write, never send a key or question.
let updated24 = null,
  busy24 = false;
try {
  updated24 = new BroadcastChannel('math1up-bank-ready-24');
  updated24.onmessage = () => scan24();
} catch {}
function signal24() {
  try {
    updated24?.postMessage('ready');
  } catch {}
}
function scan24() {
  if (!vault23 || busy24 || !can15() || Date.now() - last15 > 90000) return;
  busy24 = true;
  setTimeout(() => {
    busy24 = false;
    if (!vault23 || !can15() || Date.now() - last15 > 90000) return;
    for (const [id, v] of queue15) if (v.flight) recover24(id, v);
    for (const btn of document.querySelectorAll('.sp[data-u] [data-again15]')) {
      const el = btn.parentElement;
      if (el.isConnected) recover24(Number(el.dataset.u), null, btn);
    }
  }, 85);
}
async function recover24(id, item, btn = null) {
  const v = vault23;
  if (!v || !can15() || Date.now() - last15 > 90000) return false;
  const data = await unwrap23(v, String(id), await readBank23(v.id + '/' + id));
  if (!data || !can15() || v !== vault23 || v.epoch !== epoch15) return false;
  if (item && queue15.get(id) !== item) return false;
  if (btn && !btn.isConnected) return false;
  const url = memory15.get(id) || 'data:image/webp;base64,' + data;
  if (!memory15.has(id)) cache21(id, url);
  if (item) {
    const f = item.flight;
    queue15.delete(id);
    item.resolve(url);
    if (f && !f.jobs.some(([k, job]) => queue15.get(k) === job)) f.abort();
  }
  if (btn) show15(btn.parentElement);
  return true;
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) scan24();
  });
  window.addEventListener('online', scan24);
}

async function strips23(ids, signal) {
  const v = vault23,
    epoch = epoch15;
  const j = await gcall({ act: 'sprites15', ids }, false, signal);
  if (epoch !== epoch15 || signal.aborted || !can15()) return {};
  if (v && v === vault23) for (const id of ids) if (j.images?.[id]) storeBank23(v, String(id), j.images[id]);
  return j.images || {};
}
