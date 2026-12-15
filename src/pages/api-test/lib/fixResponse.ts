/**
 * 실제 서버 응답에 맞춰 API 입력의 응답 예시를 고친다 (API 테스트 › 실제 서버).
 *  - asArrayFix: 생성 타입은 객체인데 실제 데이터는 객체 배열 (Swagger 문서가 목록 응답을 객체 하나로 적은 경우)
 *      → 응답 예시를 배열로 감싸고, Swagger 스키마가 있으면 그 구조(필드 설명 · null 가능 · 유니언)를 살린 채 배열로 바꾼다
 *  - fromBody: 그 밖의 차이 — 받은 응답 본문(공통 래퍼 포함 그대로)을 응답 예시로
 */
import { type ApiInput, schemaShape, type Shape } from '@/entities/api';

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
  try {
    return { ...input, responseExample: JSON.stringify(trimArrays(JSON.parse(body)), null, 2) };
  } catch {
    return null;
  }
}

/** 응답 예시로 쓰기 전에 배열을 앞 20개로 줄인다 (타입은 앞의 요소들로 충분 · 저장 크기 줄이기) */
function trimArrays(v: unknown): unknown {
  if (Array.isArray(v)) return v.slice(0, 20).map(trimArrays);
  if (isObj(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, trimArrays(x)]));
  return v;
}
