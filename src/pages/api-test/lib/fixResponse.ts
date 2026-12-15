/**
 * 실제 서버 응답에 맞춰 API 입력의 응답 예시를 고친다 (API 테스트 › 실제 서버).
 *  - asArrayFix: 생성 타입은 객체인데 실제 데이터는 객체 배열 (Swagger 문서가 목록 응답을 객체 하나로 적은 경우)
 *      → 응답 예시를 배열로 감싸고, Swagger 스키마가 있으면 그 구조(필드 설명 · null 가능 · 유니언)를 살린 채 배열로 바꾼다
 *  - fromBody: 그 밖의 차이 — 받은 응답 본문(공통 래퍼 포함 그대로)을 응답 예시로.
 *      Swagger 구조가 있으면 받은 값으로 추론한 구조에 같은 이름 필드의 설명 · 타입 이름을 옮기고, null · 빈 배열이라 모르는 값은 Swagger 타입을 쓴다.
 *      Swagger 에만 있고 이번 응답에 없던 필드는 선택(?) 필드로 남긴다 — 단 이름이 하나도 겹치지 않는 객체면 Swagger 설명이 틀린 것으로 보고 버린다
 */
import { type ApiInput, infer, schemaShape, type Shape } from '@/entities/api';

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const nonNull = (s: Shape): Shape => (s.kind === 'union' ? (s.options.find((o) => o.kind !== 'null') ?? s) : s);

/** 데이터(공통 래퍼 해제 후)가 객체 배열인데 응답 예시가 객체 하나면, 배열로 고친 입력 — 아니면 null */
export function asArrayFix(input: ApiInput, data: unknown): ApiInput | null {
  if (!Array.isArray(data) || !data.every(isObj)) return null;
  let ex: unknown;
  try {
    ex = JSON.parse(input.responseExample);
  } catch {
    return null;
  }
  const key = input.unwrapKey.trim();
  let nextEx: unknown;
  if (key) {
    if (!isObj(ex) || !isObj(ex[key])) return null;
    nextEx = { ...ex, [key]: [ex[key]] };
  } else {
    if (!isObj(ex)) return null;
    nextEx = [ex];
  }
  const example = JSON.stringify(nextEx, null, 2);
  // Swagger 에서 가져온 구조가 쓰이고 있으면 그것도 배열로 (안 그러면 예시 추론으로 필드 설명이 사라진다)
  const src = schemaShape(input.schema?.response, input.responseExample);
  let shape: Shape | undefined;
  if (src && key && src.kind === 'object') shape = { ...src, fields: src.fields.map((f) => (f.key === key ? { ...f, shape: { kind: 'array', item: nonNull(f.shape) } } : f)) };
  else if (src && !key && nonNull(src).kind === 'object') shape = { kind: 'array', item: nonNull(src) };
  return { ...input, responseExample: example, schema: shape ? { ...input.schema, response: { example, shape } } : input.schema };
}

/** 받은 응답 본문을 응답 예시로 한 입력 — 본문이 JSON 이 아니면 null */
export function fromBody(input: ApiInput, body: string): ApiInput | null {
  let value: unknown;
  try {
    value = trimArrays(JSON.parse(body));
  } catch {
    return null;
  }
  const example = JSON.stringify(value, null, 2);
  const src = schemaShape(input.schema?.response, input.responseExample);
  return { ...input, responseExample: example, schema: src ? { ...input.schema, response: { example, shape: keepDocs(infer(value), src) } } : input.schema };
}

/** 받은 값으로 추론한 구조(got)에 Swagger 구조(doc)의 설명 · 타입 이름 · null 가능을 옮긴다 — 모양은 받은 값 기준 */
function keepDocs(got: Shape, doc: Shape | undefined): Shape {
  if (!doc) return got;
  const out = keepDocsInner(got, doc);
  const docNullable = doc.kind === 'union' && doc.options.some((o) => o.kind === 'null');
  return docNullable && out.kind !== 'union' && out.kind !== 'null' ? { kind: 'union', options: [out, { kind: 'null' }] } : out;
}

function keepDocsInner(got: Shape, doc: Shape): Shape {
  const d = nonNull(doc);
  // null · 빈 배열 요소처럼 받은 값으로는 모르는 타입 → Swagger 타입 (null 가능)
  if (got.kind === 'null') return d.kind === 'null' ? got : { kind: 'union', options: [d, { kind: 'null' }] };
  if (got.kind === 'unknown') return doc;
  if (got.kind === 'array') return { kind: 'array', item: keepDocs(got.item, d.kind === 'array' ? d.item : undefined) };
  if (got.kind === 'object') {
    const df = d.kind === 'object' ? d.fields : [];
    const name = d.kind === 'object' ? d.name : undefined;
    return {
      ...got,
      ...(name && !got.name ? { name } : {}),
      fields: [
        ...got.fields.map((f) => {
          const m = df.find((x) => x.key === f.key);
          return m ? { ...f, desc: f.desc ?? m.desc, shape: keepDocs(f.shape, m.shape) } : f;
        }),
        ...(df.some((m) => got.fields.some((f) => f.key === m.key)) ? df.filter((m) => !got.fields.some((f) => f.key === m.key)).map((m) => ({ ...m, optional: true })) : []),
      ],
    };
  }
  if (got.kind === 'union') return { kind: 'union', options: got.options.map((o) => (o.kind === 'null' ? o : keepDocs(o, d.kind === 'union' ? undefined : d))) };
  return got;
}

/** 응답 예시로 쓰기 전에 배열을 앞 20개로 줄인다 (타입은 앞의 요소들로 충분 · 저장 크기 줄이기) */
function trimArrays(v: unknown): unknown {
  if (Array.isArray(v)) return v.slice(0, 20).map(trimArrays);
  if (isObj(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, trimArrays(x)]));
  return v;
}
