/**
 * zip 만들기 (압축하지 않는 저장 방식) — 생성 파일을 폴더 구조 그대로 한 파일로 내려받는다.
 * 생성 코드는 작아서 압축이 필요 없고, 폐쇄망에서 쓰도록 패키지를 더하지 않는다.
 */
const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (data: Uint8Array) => {
  let c = 0xffffffff;
  for (const b of data) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

/** 작은 끝(little-endian) 순서로 이어 붙인다 — [값, 바이트 수] */
function bytes(...fields: [number, 2 | 4][]): Uint8Array {
  const out = new Uint8Array(fields.reduce((n, [, size]) => n + size, 0));
  const view = new DataView(out.buffer);
  let at = 0;
  for (const [v, size] of fields) {
    if (size === 2) view.setUint16(at, v, true);
    else view.setUint32(at, v, true);
    at += size;
  }
  return out;
}

/** 압축을 풀 폴더 밖으로 나가는 경로(../ · 맨 앞 /)는 만들지 않는다 */
const safePath = (p: string) =>
  p
    .replace(/\\/g, '/')
    .split('/')
    .filter((s) => s && s !== '.' && s !== '..')
    .join('/');

export function zipFiles(files: { path: string; text: string }[], now = new Date()): Uint8Array<ArrayBuffer> {
  const enc = new TextEncoder();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((Math.max(now.getFullYear(), 1980) - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const body: Uint8Array[] = [];
  const list: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(safePath(f.path));
    const data = enc.encode(f.text);
    // 0x0800 = 이름이 UTF-8 (한글 경로)
    const common: [number, 2 | 4][] = [[20, 2], [0x0800, 2], [0, 2], [time, 2], [date, 2], [crc32(data), 4], [data.length, 4], [data.length, 4], [name.length, 2], [0, 2]];
    const head = bytes([0x04034b50, 4], ...common);
    body.push(head, name, data);
    list.push(bytes([0x02014b50, 4], [20, 2], ...common, [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]), name);
    offset += head.length + name.length + data.length;
  }
  const size = list.reduce((n, x) => n + x.length, 0);
  const all = [...body, ...list, bytes([0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [size, 4], [offset, 4], [0, 2])];
  const out = new Uint8Array(all.reduce((n, x) => n + x.length, 0));
  let at = 0;
  for (const x of all) {
    out.set(x, at);
    at += x.length;
  }
  return out;
}
