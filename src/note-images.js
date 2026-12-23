import { canStudy } from './access.js';
import { callServer } from './api.js';
import { state } from './state.js';
import { studentInfo } from './student-info.js';

// Immutable images only, scoped to this open session. Comments and access are rechecked.
const noteImages = new Map();
const imageRequests = new Map();
export let thumbObserver = null;
export function clearNoteImages() {
  thumbObserver?.disconnect();
  noteImages.clear();
  imageRequests.clear();
  notePreviews.clear();
  state.hasPreviews = false;
}
export function cacheNoteImage(id, src) {
  if (!canStudy() || !src || src.length > 3000000) return;
  while (noteImages.size >= 12) noteImages.delete(noteImages.keys().next().value);
  noteImages.set(id, src);
}
export async function noteImage(id, shared = false) {
  if (!canStudy()) throw { code: 'approval_required' };
  if (!shared && noteImages.has(id)) return noteImages.get(id);
  if (imageRequests.has(id)) return imageRequests.get(id);
  const epoch = state.accessEpoch;
  const run = callServer({ act: 'img', id, stu: studentInfo() }).then((j) => {
    if (epoch !== state.accessEpoch || !canStudy()) throw { code: 'session' };
    if (!shared) cacheNoteImage(id, j.src);
    return j.src;
  });
  imageRequests.set(id, run);
  try {
    return await run;
  } finally {
    if (imageRequests.get(id) === run) imageRequests.delete(id);
  }
}
export async function fetchNote(id, archive = 0) {
  if (archive) return Promise.all([noteImage(id), callServer({ act: 'conversation10', id, archive })]);
  const image18 = !noteImages.has(id) && !imageRequests.has(id);
  const [data, img] = await Promise.all([
    callServer({ act: 'coach9', id, image18 }),
    image18 ? null : noteImage(id),
  ]);
  const src = data.src || img || (await noteImage(id));
  if (data.src) cacheNoteImage(id, src);
  return [src, data];
}
// Encode off the UI thread where the browser supports it. Keep canvas size for ink alignment.
function encodeCanvas(c, mime, quality) {
  return new Promise((resolve) => {
    try {
      c.toBlob(resolve, mime, quality);
    } catch {
      resolve(null);
    }
  });
}
function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}
export async function packNoteImage(c) {
  let png = '',
    thumb23 = '';
  try {
    const web = await encodeCanvas(c, 'image/webp', 0.92);
    if (web?.type === 'image/webp' && web.size > 0) {
      const lossless = await encodeCanvas(c, 'image/png');
      png = await blobToDataUrl(lossless?.size && lossless.size < web.size ? lossless : web);
    }
  } catch {}
  if (!png) png = c.toDataURL('image/png');
  try {
    const t = document.createElement('canvas'),
      ctx = t.getContext('2d');
    for (const w of [400, 280, 200]) {
      t.width = w;
      t.height = Math.max(1, Math.round((c.height * w) / c.width));
      ctx.drawImage(c, 0, 0, t.width, t.height);
      const b = await encodeCanvas(t, 'image/webp', 0.77);
      if (b?.type === 'image/webp' && b.size && b.size <= 34500) {
        thumb23 = await blobToDataUrl(b);
        break;
      }
    }
  } catch {}
  return { png, thumb23 };
}
export const notePreviews = new Map();
export function paintThumbs() {
  thumbObserver?.disconnect();
  const epoch = state.accessEpoch,
    queue = [],
    fallback = [];
  let busy = 0,
    fetching = false;
  const valid = () =>
    epoch === state.accessEpoch && canStudy() && state.view === 'notes' && thumbObserver === obs;
  const full = () => {
    while (valid() && busy < 3 && fallback.length) {
      const { im, id } = fallback.shift();
      if (!im.isConnected) continue;
      busy++;
      noteImage(id, !!im.dataset.simg)
        .then((src) => {
          if (valid() && im.isConnected) im.src = src;
        })
        .catch(() => {
          im.alt = '미리보기 불러오기 실패 · 눌러서 열기';
        })
        .finally(() => {
          busy--;
          full();
        });
    }
  };
  const load = async () => {
    if (fetching || !valid()) return;
    fetching = true;
    try {
      while (valid() && queue.length) {
        const batch = queue.splice(0, 10).filter((x) => x.im.isConnected);
        const ids = [
          ...new Set(
            batch
              .filter(({ im, id }) => im.dataset.simg || (!notePreviews.has(id) && !noteImages.has(id)))
              .map((x) => x.id),
          ),
        ];
        let thumbs = new Map();
        if (state.hasPreviews && ids.length)
          try {
            const j = await callServer({ act: 'thumbs23', ids, stu: studentInfo() });
            thumbs = new Map(j.thumbs || []);
          } catch {}
        if (!valid()) break;
        for (const { im, id } of batch) {
          const src = thumbs.get(id) || (!im.dataset.simg && (notePreviews.get(id) || noteImages.get(id)));
          if (!src) {
            fallback.push({ im, id });
            continue;
          }
          if (thumbs.has(id) && !im.dataset.simg) {
            if (notePreviews.size >= 40) notePreviews.delete(notePreviews.keys().next().value);
            notePreviews.set(id, src);
          }
          if (im.isConnected) im.src = src;
        }
        full();
      }
    } finally {
      fetching = false;
    }
  };
  const obs = (thumbObserver = new IntersectionObserver(
    (entries) => {
      for (const e of entries)
        if (e.isIntersecting) {
          const im = e.target;
          obs.unobserve(im);
          const id = im.dataset.simg || state.notes?.[+im.dataset.gimg]?.id;
          if (!id || !im.isConnected || im.dataset.done) continue;
          im.dataset.done = '1';
          queue.push({ im, id });
        }
      load();
    },
    { rootMargin: '240px 0px' },
  ));
  document
    .querySelectorAll('img[data-gimg]:not([data-done]),img[data-simg]:not([data-done])')
    .forEach((im) => obs.observe(im));
}
