/**
 * 문서의 이름 붙은 스키마 목록 (OpenAPI 3 components.schemas · Swagger 2.0 definitions) — 응답 정의가 빠진 API 의 응답 모양 고르기.
 * 어떤 문서든 같은 규칙: API 태그와 주소의 고정 경로 조각(Users · order-items …)을 스키마 이름(User · OrderItemDto …)과 단수 · 대소문자 · 구분자 무시로 맞춰 추천을 앞에 둔다.
 */
import type { Shape } from '@/entities/api';
import type { Json, OpenApiDoc } from '../model/types';
import { exampleFromShape, schemaToShape } from './schema';

export interface SchemaSuggestion {
  /** 스키마 이름 그대로 (User · OrderItemDto) */
  name: string;
  /** 목록 모양(배열)으로 넣는지 */
  list: boolean;
  /** 주소와 이름이 맞아 추천하는지 */
  recommended: boolean;
  shape: Shape;
  /** 예시 JSON (보기 좋게) */
  example: string;
  /** 최상위 필드 이름 (설명용) */
  fields: string[];
}

/** 비교용 이름 — 소문자, 구분자 · Dto · Response 꼬리 제거, 단수 */
const norm = (s: string) => {
  const n = s.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/(dto|vo|model|response|resource|entity)$/, '');
  if (/ies$/.test(n)) return n.replace(/ies$/, 'y');
  if (/(ss|us)$/.test(n)) return n;
  if (/(x|z|ch|sh|ses)$/.test(n.replace(/es$/, '')) && /es$/.test(n)) return n.replace(/es$/, '');
  return n.replace(/s$/, '');
};

/** 문서의 이름 붙은 스키마들 */
export function namedSchemas(doc: OpenApiDoc): { name: string; ref: string }[] {
  const raw = doc.raw as Json;
  const v3 = raw?.components?.schemas as Record<string, Json> | undefined;
  if (v3) return Object.keys(v3).map((name) => ({ name, ref: `#/components/schemas/${name}` }));
  const v2 = raw?.definitions as Record<string, Json> | undefined;
  return v2 ? Object.keys(v2).map((name) => ({ name, ref: `#/definitions/${name}` })) : [];
}

/**
 * 이 주소의 응답으로 쓸 만한 스키마들 — 추천(태그 · 주소와 이름이 맞음)이 먼저, 그다음 나머지 객체 스키마 이름순.
 * 추천 순서: 태그와 같은 이름(보통 컨트롤러 = 돌려주는 자원, /Authors/authors/books/{idBook} 의 Authors) → 뒤쪽 경로 조각.
 * 추천은 단건 · 목록(배열) 둘 다 주고, 주소가 경로 파라미터로 끝나면({id}) 단건을, 아니면(GET 모음) 목록을 먼저.
 */
export function responseSchemaSuggestions(doc: OpenApiDoc, path: string, method: string, tag = ''): SchemaSuggestion[] {
  const segs = path
    .split('?')[0]
    .split('/')
    .filter((s) => s && !/^\{.*\}$|^:/.test(s) && !/^v\d+$|^api$/i.test(s))
    .map(norm);
  const endsWithParam = /(\{[^}]+\}|:[A-Za-z_]\w*)\/?$/.test(path.split('?')[0]);
  const listFirst = method.toUpperCase() === 'GET' && !endsWithParam;
  const out: SchemaSuggestion[] = [];
  const make = (name: string, ref: string, list: boolean, recommended: boolean): SchemaSuggestion => {
    const shape: Shape = schemaToShape(doc.raw, list ? { type: 'array', items: { $ref: ref } } : { $ref: ref });
    const root = list && shape.kind === 'array' ? shape.item : shape;
    return { name, list, recommended, shape, example: JSON.stringify(exampleFromShape(shape), null, 2), fields: root.kind === 'object' ? root.fields.map((f) => f.key) : [] };
  };
  const all = namedSchemas(doc);
  // 태그(0.5)가 가장 앞, 그다음 뒤쪽 경로 조각일수록 앞 (/users/{id}/orders → Order 가 User 보다 앞)
  const tagName = norm(tag);
  const score = (name: string) => {
    const n = norm(name);
    if (tagName && n === tagName) return 0.5;
    for (let i = segs.length - 1; i >= 0; i--) if (segs[i] && segs[i] === n) return segs.length - i;
    return 0;
  };
  const hits = all.map((s) => ({ ...s, score: score(s.name) })).filter((s) => s.score > 0).sort((a, b) => a.score - b.score);
  for (const h of hits) for (const list of listFirst ? [true, false] : [false, true]) out.push(make(h.name, h.ref, list, true));
  const hitNames = new Set(hits.map((h) => h.name));
  for (const s of [...all].sort((a, b) => a.name.localeCompare(b.name))) {
    if (hitNames.has(s.name)) continue;
    const one = make(s.name, s.ref, false, false);
    if (one.shape.kind === 'object') out.push(one); // 열거형 · 원시 값 스키마는 응답 모양으로 쓰지 않는다
  }
  return out;
}
