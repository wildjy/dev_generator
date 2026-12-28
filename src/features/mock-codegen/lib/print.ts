/** 값 → 생성 코드의 글자 (객체 · 배열 · 파일) */
import { propKey } from '@/entities/api';

/** 글자 그대로 적을 코드 (undefined as never 등) */
export class Raw {
  constructor(readonly code: string) {}
}

export const quote = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r/g, '\\r').replace(/\n/g, '\\n').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')}'`;
/** 한 줄 주석 · 제목에 넣을 글자 */
export const oneLine = (s: string) => s.replace(/\s+/g, ' ').replace(/\*\//g, '* /').trim();

const WIDTH = 100;

/** pad = 이 값이 놓이는 줄의 들여쓰기 */
export function printValue(v: unknown, pad = ''): string {
  if (v instanceof Raw) return v.code;
  if (v instanceof File) return `new File(['목 파일'], ${quote(v.name)}, { type: ${quote(v.type)} })`;
  if (typeof v === 'string') return quote(v);
  if (v === undefined) return 'undefined';
  if (v === null || typeof v !== 'object') return String(v);
  const next = `${pad}  `;
  const many = Array.isArray(v);
  const parts = many ? v.map((x) => printValue(x, next)) : Object.entries(v).map(([k, x]) => `${propKey(k)}: ${printValue(x, next)}`);
  if (!parts.length) return many ? '[]' : '{}';
  const flat = many ? `[${parts.join(', ')}]` : `{ ${parts.join(', ')} }`;
  if (!flat.includes('\n') && pad.length + flat.length <= WIDTH) return flat;
  return [many ? '[' : '{', ...parts.map((p) => `${next}${p},`), `${pad}${many ? ']' : '}'}`].join('\n');
}

/** 인자 목록 → 호출 괄호 안 */
export const printArgs = (args: unknown[], pad: string) => args.map((a) => printValue(a, pad)).join(', ');
