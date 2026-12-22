/** 결과 표시용 글자 · 색 변환 */

export const pretty = (text: string | undefined | null) => {
  if (text === undefined || text === null) return '';
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
};

export const show = (v: unknown) =>
  v === undefined ? 'undefined' : typeof Blob !== 'undefined' && v instanceof Blob ? `Blob { type: "${v.type || '(없음)'}", size: ${v.size} }` : JSON.stringify(v, null, 2);

/**
 * 요청 주소 → 경로 · 쿼리 [이름, 값] 목록 (표시용).
 * 빈 쿼리(`/products?` — ky 는 보낼 값이 없어도 ? 를 붙임) · 끝의 & · 연달아 붙은 && 는 쿼리로 치지 않는다.
 * `?flag` 처럼 = 가 없는 쿼리는 빈 값.
 */
export function queryParts(url: string): { base: string; params: [string, string][] } {
  const i = url.indexOf('?');
  if (i < 0) return { base: url, params: [] };
  const dec = (s: string) => {
    try {
      return decodeURIComponent(s.replace(/\+/g, ' '));
    } catch {
      return s;
    }
  };
  const params = url
    .slice(i + 1)
    .split('#')[0]
    .split('&')
    .filter(Boolean)
    .map((p): [string, string] => {
      const at = p.indexOf('=');
      return at < 0 ? [dec(p), ''] : [dec(p.slice(0, at)), dec(p.slice(at + 1))];
    });
  return { base: url.slice(0, i), params };
}

export const statusTone = (status?: number) => (status === undefined ? 'gray' : status < 300 ? 'teal' : status < 500 ? 'amber' : 'red');
