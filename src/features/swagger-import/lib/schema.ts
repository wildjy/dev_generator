/** 스키마 → 구조(Shape) · 예시 값 ($ref · allOf · oneOf/anyOf · nullable · enum · 배열) */
import { exampleFromShape, type Field, infer, pascalCase, type Shape, type ValueRules } from '@/entities/api';
import type { Json } from '../model/types';
import { MAX_DEPTH } from '../model/constants';

// 예시 값은 entities/api 로 옮김 (UI 컴포넌트도 씀) — 이 슬라이스 안의 기존 import 는 그대로
export { exampleFromShape };

export const refName = (ref: string) => ref.split('/').pop() ?? '';
/** DTO / Dto 꼬리 제거, 식별자로 쓸 수 있게 정리 */
export const typeNameOf = (name: string) => pascalCase(name.replace(/(DTO|Dto|dto)$/, '')) || '';

export function resolveRef(doc: Json, ref: string): Json {
  if (!ref.startsWith('#/')) return undefined; // 외부 파일 참조는 지원하지 않음
  return ref
    .slice(2)
    .split('/')
    .map((s) => s.replace(/~1/g, '/').replace(/~0/g, '~'))
    .reduce((o: Json, k) => (o == null ? o : o[k]), doc);
}

/** $ref 를 따라가 실제 스키마와 이름을 얻는다 */
export function deref(doc: Json, schema: Json, seen: string[] = []): { schema: Json; name?: string; seen: string[] } {
  let s = schema;
  let name: string | undefined;
  const chain = [...seen];
  for (let i = 0; s && s.$ref && i < 20; i++) {
    if (chain.includes(s.$ref)) return { schema: undefined, name, seen: chain }; // 순환 참조
    chain.push(s.$ref);
    name = refName(s.$ref);
    s = resolveRef(doc, s.$ref);
  }
  return { schema: s, name, seen: chain };
}

export const typeOfSchema = (s: Json): string | undefined => {
  if (!s) return undefined;
  if (Array.isArray(s.type)) return s.type.find((t: string) => t !== 'null');
  return s.type;
};
export const isNullable = (s: Json) => !!s && (s.nullable === true || (Array.isArray(s.type) && s.type.includes('null')));

/** 스키마 → 구조(Shape). 순환 참조는 unknown 으로 끊는다 */
export function schemaToShape(doc: Json, schema: Json, seen: string[] = [], depth = 0): Shape {
  if (!schema || depth > MAX_DEPTH) return { kind: 'unknown' };
  const r = deref(doc, schema, seen);
  const s = r.schema;
  if (!s) return { kind: 'unknown' };
  const base = fillFromExample(shapeOf(doc, s, r.seen, depth, r.name), s.example ?? schema.example);
  return isNullable(s) || isNullable(schema) ? withNull(base) : base;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/**
 * 스키마의 example 로 구조를 채운다 — 속성이 정의되지 않은 객체 · 항목 타입이 없는 배열은 example 에서 추론하고,
 * 원시 값 · 배열 항목에는 example 값을 넣는다 (요청 본문 · 응답 예시가 "필드이름" 같은 자리표시 대신 문서의 예시 값이 되도록).
 * 예: universities: { type: array, items: { type: object }, example: [{ keyword, initial }] } → [{ keyword, initial }]
 */
export function fillFromExample(s: Shape, ex: unknown): Shape {
  if (ex === undefined || ex === null) return s;
  switch (s.kind) {
    case 'unknown':
      return infer(ex);
    case 'prim':
      return s.example === undefined && typeof ex === s.t ? { ...s, example: ex } : s;
    case 'array':
      return Array.isArray(ex) && ex.length ? { ...s, item: fillFromExample(s.item, ex[0]) } : s;
    case 'object':
      return isObj(ex) ? { ...s, fields: s.fields.map((f) => ({ ...f, shape: fillFromExample(f.shape, ex[f.key]) })) } : s;
    case 'record': {
      const first = isObj(ex) ? Object.values(ex)[0] : undefined;
      return first === undefined ? s : { ...s, value: fillFromExample(s.value, first) };
    }
    case 'union':
      return { kind: 'union', options: s.options.map((o) => (o.kind === 'null' || o.kind === 'unknown' ? o : fillFromExample(o, ex))) };
    default:
      return s;
  }
}

export const withNull = (s: Shape): Shape =>
  s.kind === 'null' ? s : s.kind === 'union' ? (s.options.some((o) => o.kind === 'null') ? s : { kind: 'union', options: [...s.options, { kind: 'null' }] }) : { kind: 'union', options: [s, { kind: 'null' }] };

/** 모양 없이 제약만 적은 allOf 조각 — { required: [...] } · { description } · { nullable } · { type: object, required } */
const isConstraintOnly = (p: Json) =>
  !!p && !['properties', 'items', 'allOf', 'oneOf', 'anyOf', 'enum'].some((k) => p[k]) && !(p.additionalProperties && typeof p.additionalProperties === 'object') && [undefined, 'object'].includes(typeOfSchema(p));

export function shapeOf(doc: Json, s: Json, seen: string[], depth: number, name?: string): Shape {
  // allOf: 객체들을 합친다
  if (Array.isArray(s.allOf)) {
    const raws = s.allOf.map((p: Json) => deref(doc, p, seen).schema);
    // 제약만 적은 조각은 모양 합치기에서 빼고 required 만 쓴다 (모두 제약뿐이면 그대로 — 구조를 모름)
    const shaped = s.allOf.filter((_: Json, i: number) => !isConstraintOnly(raws[i]));
    const parts = (shaped.length ? shaped : s.allOf).map((p: Json) => schemaToShape(doc, p, seen, depth + 1));
    const own = s.properties ? shapeOf(doc, { ...s, allOf: undefined }, seen, depth) : undefined;
    const objs = [...parts, ...(own ? [own] : [])].filter((p): p is Extract<Shape, { kind: 'object' }> => p.kind === 'object');
    if (objs.length && objs.length === parts.length + (own ? 1 : 0)) {
      const fields = new Map<string, Field>();
      for (const o of objs) for (const f of o.fields) fields.set(f.key, f);
      // 한 조각의 required 가 다른 조각의 필드를 가리킬 수 있다
      const required: string[] = [s, ...raws].flatMap((p: Json) => (Array.isArray(p?.required) ? p.required : []));
      for (const k of required) if (fields.has(k)) fields.set(k, { ...fields.get(k)!, optional: false });
      return { kind: 'object', fields: [...fields.values()], name: name ? typeNameOf(name) : undefined };
    }
    // 하나뿐이면 그것 (nullable 래핑용 allOf: [{$ref}] 패턴)
    if (parts.length === 1 && !own) return nameIt(parts[0], name);
  }
  // oneOf / anyOf: type 이 같이 지정돼 있으면 그 타입을, 아니면 유니온
  const alts = s.oneOf ?? s.anyOf;
  if (Array.isArray(alts) && alts.length) {
    const t = typeOfSchema(s);
    if (t && t !== 'object') return prim(t, s);
    const options = alts.map((a: Json) => schemaToShape(doc, a, seen, depth + 1));
    return dedupeUnion(options);
  }
  if (Array.isArray(s.enum) && s.enum.length) {
    const vals = s.enum.filter((v: unknown) => v !== null);
    const t = typeOfSchema(s) ?? (typeof vals[0] === 'number' ? 'number' : 'string');
    const shape = prim(t, s);
    if (shape.kind === 'prim') shape.enum = vals;
    return s.enum.includes(null) ? withNull(shape) : shape;
  }
  const t = typeOfSchema(s) ?? (s.properties ? 'object' : s.items ? 'array' : undefined);
  if (t === 'array') {
    // 항목 속성을 배열 쪽에 잘못 적은 스키마 (items: { type: object } + 배열에 properties) → 항목 속성으로
    const items = s.properties && (!s.items || (!s.items.$ref && !s.items.properties)) ? { ...s.items, type: 'object', properties: s.properties, required: s.required } : s.items;
    const rules = rulesOf(s, 'array');
    return { kind: 'array', item: items ? schemaToShape(doc, items, seen, depth + 1) : { kind: 'unknown' }, ...(rules ? { rules } : {}) };
  }
  if (t === 'object') {
    if (!s.properties || !Object.keys(s.properties).length) {
      // 키는 자유, 값 모양만 정해진 객체 (additionalProperties: { type: integer }) → Record<string, number>
      const ap = s.additionalProperties;
      if (ap && typeof ap === 'object' && Object.keys(ap).length) return { kind: 'record', value: schemaToShape(doc, ap, seen, depth + 1) };
      // 속성이 정의되지 않은 객체 (additionalProperties: true · 데코레이터 누락 DTO 등) → 구조를 알 수 없음
      return { kind: 'unknown' };
    }
    const required: string[] = s.required ?? [];
    const fields: Field[] = Object.entries<Json>(s.properties).map(([key, p]) => {
      const desc = typeof p?.description === 'string' ? p.description : undefined;
      return { key, shape: schemaToShape(doc, p, seen, depth + 1), optional: !required.includes(key), desc: desc || undefined };
    });
    return { kind: 'object', fields, name: name ? typeNameOf(name) : undefined };
  }
  if (t) return prim(t, s);
  return { kind: 'unknown' };
}

export const nameIt = (s: Shape, name?: string): Shape => (s.kind === 'object' && name && !s.name ? { ...s, name: typeNameOf(name) } : s);

export function prim(t: string, s: Json): Shape {
  const rules = rulesOf(s, t);
  const r = rules ? { rules } : {};
  if (t === 'integer' || t === 'number') return { kind: 'prim', t: 'number', example: exampleValue(s), ...r };
  if (t === 'boolean') return { kind: 'prim', t: 'boolean', example: exampleValue(s) };
  if (t === 'string') return { kind: 'prim', t: 'string', example: exampleValue(s), ...r };
  return { kind: 'unknown' };
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
/**
 * 스키마의 검증 키워드 → ValueRules (없으면 undefined).
 * exclusiveMinimum 은 3.0(boolean + minimum) · 3.1(숫자) 둘 다 읽는다.
 */
export function rulesOf(s: Json, t = s?.type): ValueRules | undefined {
  if (!s || typeof s !== 'object') return undefined;
  const r: ValueRules = {};
  if (t === 'integer') r.integer = true;
  if (t === 'integer' || t === 'number') {
    const exMin = num(s.exclusiveMinimum);
    const exMax = num(s.exclusiveMaximum);
    if (exMin !== undefined) [r.min, r.exclusiveMin] = [exMin, true];
    else if (num(s.minimum) !== undefined) [r.min, r.exclusiveMin] = [s.minimum, s.exclusiveMinimum === true || undefined];
    if (exMax !== undefined) [r.max, r.exclusiveMax] = [exMax, true];
    else if (num(s.maximum) !== undefined) [r.max, r.exclusiveMax] = [s.maximum, s.exclusiveMaximum === true || undefined];
  }
  if (t === 'string') {
    if (num(s.minLength) !== undefined) r.minLength = s.minLength;
    if (num(s.maxLength) !== undefined) r.maxLength = s.maxLength;
    if (typeof s.pattern === 'string' && s.pattern) r.pattern = s.pattern;
    if (typeof s.format === 'string' && s.format) r.format = s.format;
    // OpenAPI 3.1 — 바이너리는 format 대신 contentMediaType (contentEncoding 이 있으면 base64 글자, json 이면 JSON 글자)
    else if (typeof s.contentMediaType === 'string' && !s.contentEncoding && !/json/i.test(s.contentMediaType)) r.format = 'binary';
  }
  if (t === 'array') {
    if (num(s.minItems) !== undefined) r.minItems = s.minItems;
    if (num(s.maxItems) !== undefined) r.maxItems = s.maxItems;
  }
  for (const k of Object.keys(r) as (keyof ValueRules)[]) if (r[k] === undefined) delete r[k];
  return Object.keys(r).length ? r : undefined;
}

export const exampleValue = (s: Json) => (s?.example !== undefined ? s.example : s?.default !== undefined ? s.default : Array.isArray(s?.enum) ? s.enum[0] : undefined);

export function dedupeUnion(options: Shape[]): Shape {
  const out: Shape[] = [];
  for (const o of options.flatMap((x) => (x.kind === 'union' ? x.options : [x]))) {
    if (o.kind === 'prim' && out.some((x) => x.kind === 'prim' && x.t === o.t && !x.enum && !o.enum)) continue;
    if (o.kind === 'null' && out.some((x) => x.kind === 'null')) continue;
    out.push(o);
  }
  return out.length === 1 ? out[0] : { kind: 'union', options: out };
}

