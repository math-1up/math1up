import { studentNumber } from './roster.js';
import { studyProfile } from './student-info.js';

export async function readRosterFile(file) {
  if (!file || file.size > 5000000 || !file.name.toLowerCase().endsWith('.xlsx'))
    throw Error('5MB 이하의 .xlsx 파일을 선택하세요.');
  const bytes = new Uint8Array(await file.arrayBuffer()),
    view8 = new DataView(bytes.buffer),
    u = (i) => view8.getUint32(i, true),
    v = (i) => view8.getUint16(i, true);
  const decoder = new TextDecoder(),
    files = new Map();
  let end = bytes.length - 22;
  while (end >= 0 && u(end) !== 0x06054b50) end--;
  if (end < 0 || v(end + 10) > 500) throw Error('암호가 없는 엑셀 양식을 사용하세요.');
  let p = u(end + 16);
  for (let i = 0; i < v(end + 10); i++) {
    if (u(p) !== 0x02014b50) throw Error('손상된 엑셀 파일입니다.');
    const path = decoder.decode(bytes.slice(p + 46, p + 46 + v(p + 28)));
    files.set(path, { off: u(p + 42), method: v(p + 10), size: u(p + 20), raw: u(p + 24) });
    p += 46 + v(p + 28) + v(p + 30) + v(p + 32);
  }
  const xml = async (path) => {
    const item = files.get(path);
    if (!item || item.raw > 12000000) throw Error('학생명단 양식의 첫 번째 시트를 확인하세요.');
    const { off, method, size } = item,
      start = off + 30 + v(off + 26) + v(off + 28);
    let stream = new Blob([bytes.slice(start, start + size)]).stream();
    if (method === 8) stream = stream.pipeThrough(new DecompressionStream('deflate-raw'));
    else if (method !== 0) throw Error('다른 이름으로 .xlsx 파일을 다시 저장하세요.');
    const reader = stream.getReader();
    let text = '',
      len = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if ((len += value.length) > 12000000) {
        await reader.cancel();
        throw Error('시트 용량이 너무 큽니다.');
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    if (/<!DOCTYPE/i.test(text)) throw Error('지원하지 않는 파일입니다.');
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.querySelector('parsererror')) throw Error('시트를 읽을 수 없습니다.');
    return doc;
  };
  const all = (x, k) => Array.from(x.getElementsByTagNameNS('*', k)),
    str = (x) =>
      all(x, 't')
        .map((z) => z.textContent)
        .join('');
  const ss = files.has('xl/sharedStrings.xml') ? all(await xml('xl/sharedStrings.xml'), 'si').map(str) : [];
  const data = await xml('xl/worksheets/sheet1.xml'),
    lines = new Map();
  for (const cell of all(data, 'c')) {
    const hit = /^([B-E])(\d+)$/.exec(cell.getAttribute('r'));
    if (!hit || +hit[2] < 5) continue;
    const row = +hit[2],
      col = 'BCDE'.indexOf(hit[1]),
      type = cell.getAttribute('t'),
      value = all(cell, 'v')[0]?.textContent ?? '';
    if (all(cell, 'f').length || type === 'e' || type === 'b')
      throw Error(row + '행에 수식이나 오류가 있습니다. 값만 붙여넣으세요.');
    const x = String(type === 's' ? (ss[+value] ?? '') : type === 'inlineStr' ? str(cell) : value).trim();
    if (!x) continue;
    if (!lines.has(row)) lines.set(row, ['', '', '', '']);
    lines.get(row)[col] = x;
  }
  if (lines.get(5)?.join('|') !== '학년|반|번호|이름')
    throw Error('첫 시트 B5~E5에 학년, 반, 번호, 이름이 있어야 합니다.');
  lines.delete(5);
  if (!lines.size || lines.size > 2000) throw Error('B6부터 학생 1~2,000명을 입력하세요.');
  const items = [],
    seen = new Map(),
    errors = [];
  for (const [row, [g, c, n, name]] of lines) {
    const m = { g, c, n, name };
    if (![g, c, n].every((t) => /^\d{1,2}$/.test(t)) || !studyProfile(m) || /[\x00-\x1f\x7f]/.test(name)) {
      errors.push(row + '행 입력 오류');
      continue;
    }
    const id = studentNumber(m);
    if (seen.has(id)) errors.push(row + '행 학번 중복 (' + seen.get(id) + '행과 동일)');
    seen.set(id, row);
    items.push(m);
  }
  if (errors.length)
    throw Error(errors.slice(0, 8).join(' / ') + ' — 학년 1~3, 반 1~40, 번호 1~99와 이름을 확인하세요.');
  return items;
}
