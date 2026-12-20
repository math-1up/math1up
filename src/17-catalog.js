// 로그인한 계정의 수업 승인을 서버에서 확인한 뒤에만 목록을 펼친다.
let partial16 = false,
  historyError16 = false;
async function unpack16(j) {
  if (j.data) return j.data;
  if (!j.zip || typeof DecompressionStream !== 'function') return null;
  try {
    const b = atob(j.zip),
      bytes = new Uint8Array(b.length);
    for (let k = 0; k < b.length; k++) bytes[k] = b.charCodeAt(k);
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    const d = await new Response(stream).json();
    return d?.themes?.length && d?.probs?.length ? d : null;
  } catch {
    return null;
  }
}
