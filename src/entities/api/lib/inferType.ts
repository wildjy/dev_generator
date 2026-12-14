/**
 * JSON 예시값 → 구조(Shape) 추론.
 * - 배열은 모든 요소를 병합: 일부 요소에만 있는 키는 optional
 * - null 은 union 으로 (| null)
 * - 빈 배열은 unknown[]
 */
export type PrimT = 'string' | 'number' | 'boolean';

/**
 * enum · name · desc 는 Swagger 스키마에서 만들 때만 채워진다 (예시값 추론에는 없음)
 */
export type Shape =
  | { kind: 'prim'; t: PrimT; example?: unknown; enum?: (string | number | boolean)[] }
  | { kind: 'null' }
  | { kind: 'unknown' }
  | { kind: 'array'; item: Shape }
  | { kind: 'object'; fields: Field[]; name?: string }
  | { kind: 'union'; options: Shape[] };

export interface Field {
  key: string;
  shape: Shape;
  optional: boolean;
  /** 필드 설명 (JSDoc 으로 출력) */
  desc?: string;
}

export type ObjectShape = Extract<Shape, { kind: 'object' }>;

export function infer(value: unknown): Shape {
  if (value === null) return { kind: 'null' };
  if (Array.isArray(value)) {
    if (!value.length) return { kind: 'array', item: { kind: 'unknown' } };
    return { kind: 'array', item: value.map(infer).reduce(merge) };
  }
  switch (typeof value) {
    case 'string':
    case 'number':
    case 'boolean':
      return { kind: 'prim', t: typeof value as PrimT, example: value };
    case 'object':
      return {
        kind: 'object',
        fields: Object.entries(value as Record<string, unknown>).map(([key, v]) => ({ key, shape: infer(v), optional: false })),
      };
    default:
      return { kind: 'unknown' };
  }
}

function mergeObjects(a: ObjectShape, b: ObjectShape): ObjectShape {
  const fields: Field[] = [];
  const bMap = new Map(b.fields.map((f) => [f.key, f]));
  for (const fa of a.fields) {
    const fb = bMap.get(fa.key);
    if (fb) fields.push({ key: fa.key, shape: merge(fa.shape, fb.shape), optional: fa.optional || fb.optional });
    else fields.push({ ...fa, optional: true });
  }
  for (const fb of b.fields) {
    if (!a.fields.some((f) => f.key === fb.key)) fields.push({ ...fb, optional: true });
  }
  return { kind: 'object', fields };
}

const flat = (s: Shape): Shape[] => (s.kind === 'union' ? s.options.flatMap(flat) : [s]);

/** 두 구조를 하나로 병합 */
export function merge(a: Shape, b: Shape): Shape {
  if (a.kind === 'unknown') return b;
  if (b.kind === 'unknown') return a;
  const options: Shape[] = [];
  for (const s of [...flat(a), ...flat(b)]) {
    const idx = options.findIndex(
      (o) =>
        o.kind === s.kind &&
        (o.kind !== 'prim' || (s.kind === 'prim' && o.t === s.t)),
    );
    if (idx < 0) {
      options.push(s);
      continue;
    }
    const o = options[idx];
    if (o.kind === 'object' && s.kind === 'object') options[idx] = mergeObjects(o, s);
    else if (o.kind === 'array' && s.kind === 'array') options[idx] = { kind: 'array', item: merge(o.item, s.item) };
    // prim / null 같은 종류는 첫 번째(예시값) 유지
  }
  return options.length === 1 ? options[0] : { kind: 'union', options };
}

/** 구조 서명 (동일 구조 중복 제거용) */
export function signature(s: Shape): string {
  switch (s.kind) {
    case 'prim':
      return s.enum?.length ? `${s.t}<${s.enum.join('|')}>` : s.t;
    case 'null':
    case 'unknown':
      return s.kind;
    case 'array':
      return `${signature(s.item)}[]`;
    case 'union':
      return s.options.map(signature).sort().join('|');
    case 'object':
      return `{${s.fields.map((f) => `${f.key}${f.optional ? '?' : ''}:${signature(f.shape)}`).join(',')}}`;
  }
}

export type ParseResult = { ok: true; value: unknown } | { ok: false; error: string };

/**
 * Swagger Example Value 파싱. 흔한 오류 보정:
 * - 끝 쉼표 제거, 주석 제거
 */
export function parseExample(text: string): ParseResult {
  const src = text.trim();
  if (!src) return { ok: false, error: '비어 있음' };
  try {
    return { ok: true, value: JSON.parse(src) };
  } catch (e) {
    const fixed = src
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|[^:"'])\/\/.*$/gm, '$1')
      .replace(/,\s*([}\]])/g, '$1');
    try {
      return { ok: true, value: JSON.parse(fixed) };
    } catch {
      return { ok: false, error: (e as Error).message };
    }
  }
}
