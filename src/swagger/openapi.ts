/**
 * OpenAPI(Swagger) 문서 → API 연동 입력값(ApiInput) 변환.
 * - OpenAPI 3.x 와 Swagger 2.0 을 지원한다 ($ref, allOf, oneOf/anyOf, nullable, enum, 배열)
 * - 응답 · 요청 본문은 스키마 그대로의 구조(Shape)를 함께 넘겨 nullable · optional · enum · 설명이 타입에 반영되게 한다
 */
import type { Field, Shape } from '../generators/apiQuery/inferType';
import { defaultApiInput, emptyParam, type ApiInput, type HttpMethod, type ParamType, type SchemaSource } from '../generators/apiQuery/model';
import { camelCase, isIdent, pascalCase } from '../generators/apiQuery/naming';
import { suggestFnName } from '../generators/apiQuery/parseUrl';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Json = any;

export interface OpenApiDoc {
  raw: Json;
  version: string;
  title: string;
  /** servers[0].url (3.x) 또는 host + basePath (2.0) */
  serverUrl: string;
  ops: Operation[];
  /** 모든 경로의 공통 앞부분 (예: /shop/api) */
  commonPrefix: string;
}

export interface Operation {
  /** 목록 안의 고유 키 (METHOD path) */
  key: string;
  method: HttpMethod;
  path: string;
  tag: string;
  summary: string;
  description: string;
  operationId: string;
  deprecated: boolean;
  /** 인증이 필요한 API 인지 (security 지정) */
  secured: boolean;
  node: Json;
  /** path 레벨 공통 파라미터 */
  pathLevelParams: Json[];
}

const METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

/** 문서 해석. 지원하지 않는 형식이면 오류 */
export function readOpenApi(raw: Json): OpenApiDoc {
  if (!raw || typeof raw !== 'object' || !raw.paths) throw new Error('OpenAPI(Swagger) 문서가 아닙니다. paths 가 없습니다.');
  const version = String(raw.openapi ?? raw.swagger ?? '');
  if (!version) throw new Error('openapi / swagger 버전 정보가 없습니다.');
  const serverUrl = raw.servers?.[0]?.url
    ? String(raw.servers[0].url)
    : raw.host
      ? `${raw.schemes?.[0] ?? 'http'}://${raw.host}${raw.basePath ?? ''}`
      : raw.basePath ?? '';
  const globalSecured = Array.isArray(raw.security) && raw.security.length > 0;
  const ops: Operation[] = [];
  for (const [path, item] of Object.entries<Json>(raw.paths)) {
    for (const m of METHODS) {
      const node = item?.[m.toLowerCase()];
      if (!node) continue;
      ops.push({
        key: `${m} ${path}`,
        method: m,
        path,
        tag: node.tags?.[0] ?? '(태그 없음)',
        summary: node.summary ?? '',
        description: node.description ?? '',
        operationId: node.operationId ?? '',
        deprecated: !!node.deprecated,
        secured: Array.isArray(node.security) ? node.security.length > 0 : globalSecured,
        node,
        pathLevelParams: item.parameters ?? [],
      });
    }
  }
  return { raw, version, title: raw.info?.title ?? '', serverUrl, ops, commonPrefix: commonPrefix(ops.map((o) => o.path)) };
}

/** 경로들의 공통 앞부분 (세그먼트 단위, {param} 앞까지) */
export function commonPrefix(paths: string[]): string {
  if (!paths.length) return '';
  const split = paths.map((p) => p.split('/').filter(Boolean));
  const out: string[] = [];
  for (let i = 0; ; i++) {
    const seg = split[0][i];
    if (!seg || seg.startsWith('{') || !split.every((s) => s[i] === seg && s.length > i + 1)) break;
    out.push(seg);
  }
  return out.length ? `/${out.join('/')}` : '';
}

/* ───────────────────────────── 스키마 ───────────────────────────── */

const refName = (ref: string) => ref.split('/').pop() ?? '';
/** DTO / Dto 꼬리 제거, 식별자로 쓸 수 있게 정리 */
export const typeNameOf = (name: string) => pascalCase(name.replace(/(DTO|Dto|dto)$/, '')) || '';

function resolveRef(doc: Json, ref: string): Json {
  if (!ref.startsWith('#/')) return undefined; // 외부 파일 참조는 지원하지 않음
  return ref
    .slice(2)
    .split('/')
    .map((s) => s.replace(/~1/g, '/').replace(/~0/g, '~'))
    .reduce((o: Json, k) => (o == null ? o : o[k]), doc);
}

/** $ref 를 따라가 실제 스키마와 이름을 얻는다 */
function deref(doc: Json, schema: Json, seen: string[] = []): { schema: Json; name?: string; seen: string[] } {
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

const typeOfSchema = (s: Json): string | undefined => {
  if (!s) return undefined;
  if (Array.isArray(s.type)) return s.type.find((t: string) => t !== 'null');
  return s.type;
};
const isNullable = (s: Json) => !!s && (s.nullable === true || (Array.isArray(s.type) && s.type.includes('null')));

const MAX_DEPTH = 14;

/** 스키마 → 구조(Shape). 순환 참조는 unknown 으로 끊는다 */
export function schemaToShape(doc: Json, schema: Json, seen: string[] = [], depth = 0): Shape {
  if (!schema || depth > MAX_DEPTH) return { kind: 'unknown' };
  const r = deref(doc, schema, seen);
  const s = r.schema;
  if (!s) return { kind: 'unknown' };
  const base = shapeOf(doc, s, r.seen, depth, r.name);
  return isNullable(s) || isNullable(schema) ? withNull(base) : base;
}

const withNull = (s: Shape): Shape =>
  s.kind === 'null' ? s : s.kind === 'union' ? (s.options.some((o) => o.kind === 'null') ? s : { kind: 'union', options: [...s.options, { kind: 'null' }] }) : { kind: 'union', options: [s, { kind: 'null' }] };

function shapeOf(doc: Json, s: Json, seen: string[], depth: number, name?: string): Shape {
  // allOf: 객체들을 합친다
  if (Array.isArray(s.allOf)) {
    const parts = s.allOf.map((p: Json) => schemaToShape(doc, p, seen, depth + 1));
    const own = s.properties ? shapeOf(doc, { ...s, allOf: undefined }, seen, depth) : undefined;
    const objs = [...parts, ...(own ? [own] : [])].filter((p): p is Extract<Shape, { kind: 'object' }> => p.kind === 'object');
    if (objs.length && objs.length === parts.length + (own ? 1 : 0)) {
      const fields = new Map<string, Field>();
      for (const o of objs) for (const f of o.fields) fields.set(f.key, f);
      const required: string[] = s.required ?? [];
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
  if (t === 'array') return { kind: 'array', item: s.items ? schemaToShape(doc, s.items, seen, depth + 1) : { kind: 'unknown' } };
  if (t === 'object') {
    // 속성이 정의되지 않은 객체 (additionalProperties · 데코레이터 누락 DTO 등) → 구조를 알 수 없음
    if (!s.properties || !Object.keys(s.properties).length) return { kind: 'unknown' };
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

const nameIt = (s: Shape, name?: string): Shape => (s.kind === 'object' && name && !s.name ? { ...s, name: typeNameOf(name) } : s);

function prim(t: string, s: Json): Shape {
  if (t === 'integer' || t === 'number') return { kind: 'prim', t: 'number', example: exampleValue(s) };
  if (t === 'boolean') return { kind: 'prim', t: 'boolean', example: exampleValue(s) };
  if (t === 'string') return { kind: 'prim', t: 'string', example: exampleValue(s) };
  return { kind: 'unknown' };
}

const exampleValue = (s: Json) => (s?.example !== undefined ? s.example : s?.default !== undefined ? s.default : Array.isArray(s?.enum) ? s.enum[0] : undefined);

function dedupeUnion(options: Shape[]): Shape {
  const out: Shape[] = [];
  for (const o of options.flatMap((x) => (x.kind === 'union' ? x.options : [x]))) {
    if (o.kind === 'prim' && out.some((x) => x.kind === 'prim' && x.t === o.t && !x.enum && !o.enum)) continue;
    if (o.kind === 'null' && out.some((x) => x.kind === 'null')) continue;
    out.push(o);
  }
  return out.length === 1 ? out[0] : { kind: 'union', options: out };
}

/** 구조 → 예시 JSON 값 (목 서버 · 테스트 · 예시 칸 표시용) */
export function exampleFromShape(s: Shape, key = ''): unknown {
  switch (s.kind) {
    case 'prim':
      if (s.example !== undefined && s.example !== null && typeof s.example === s.t) return s.example;
      if (s.enum?.length) return s.enum[0];
      if (s.t === 'number') return 0;
      if (s.t === 'boolean') return true;
      return /date|At$|time/i.test(key) ? '2025-01-01T00:00:00.000Z' : key || 'string';
    case 'null':
      return null;
    case 'unknown':
      return {};
    case 'array':
      return [exampleFromShape(s.item, key)];
    case 'union': {
      const first = s.options.find((o) => o.kind !== 'null') ?? s.options[0];
      return exampleFromShape(first, key);
    }
    case 'object':
      return Object.fromEntries(s.fields.map((f) => [f.key, exampleFromShape(f.shape, f.key)]));
  }
}

/* ───────────────────────────── 변환 ───────────────────────────── */

/** 파라미터 스키마 → 입력 폼 타입 */
function paramType(doc: Json, p: Json): ParamType {
  const schema = deref(doc, p.schema ?? p).schema ?? {};
  let t = typeOfSchema(schema);
  if (!t && Array.isArray(schema.oneOf ?? schema.anyOf)) t = typeOfSchema(deref(doc, (schema.oneOf ?? schema.anyOf)[0]).schema);
  if (!t && Array.isArray(schema.enum)) t = typeof schema.enum[0] === 'number' ? 'number' : 'string';
  if (t === 'array') {
    const item = deref(doc, schema.items ?? p.items ?? {}).schema ?? {};
    const it = typeOfSchema(item) ?? (Array.isArray(item.enum) && typeof item.enum[0] === 'number' ? 'number' : 'string');
    return it === 'integer' || it === 'number' ? 'number[]' : 'string[]';
  }
  if (t === 'integer' || t === 'number') return 'number';
  if (t === 'boolean') return 'boolean';
  return 'string';
}

const JS_RESERVED = new Set(
  'break case catch class const continue debugger default delete do else enum export extends false finally for function if import in instanceof new null return super switch this throw true try typeof var void while with yield let static implements interface package private protected public await'.split(' '),
);

/** operationId (예: ProductController_getList) → { domain, fn } */
function namesFromOperationId(id: string): { domain?: string; fn?: string } {
  if (!id) return {};
  const m = /^(.*?)(?:Controller)?_(.+)$/.exec(id);
  const fn = camelCase(m ? m[2] : id);
  const domain = m ? camelCase(m[1]) : undefined;
  return { domain: domain && isIdent(domain) ? domain : undefined, fn: fn && isIdent(fn) ? fn : undefined };
}

/** 요청 본문 / 응답의 JSON 스키마 */
function jsonContent(content: Json): { schema?: Json; kind: 'json' | 'text' | 'form' | 'none' } {
  if (!content || typeof content !== 'object') return { kind: 'none' };
  const types = Object.keys(content);
  const json = types.find((t) => /json/i.test(t)) ?? (types.includes('*/*') ? '*/*' : undefined);
  if (json) return { schema: content[json]?.schema, kind: 'json' };
  if (types.some((t) => /multipart|form-urlencoded/i.test(t))) return { kind: 'form' };
  if (types.some((t) => /^text\//i.test(t))) return { kind: 'text' };
  return { kind: 'none' };
}

/** 2xx 응답 하나 고르기 */
function successResponse(doc: Json, op: Operation): { schema?: Json; kind: 'json' | 'text' | 'form' | 'none'; status?: string } {
  const res = op.node.responses ?? {};
  const code = ['200', '201', '202', '203', '206', '2XX', '2xx', 'default'].find((c) => res[c]) ?? Object.keys(res).find((c) => /^2/.test(c));
  if (!code) return { kind: 'none' };
  const r = deref(doc, res[code]).schema ?? {};
  if (r.content) return { ...jsonContent(r.content), status: code };
  if (r.schema) return { schema: r.schema, kind: 'json', status: code }; // Swagger 2.0
  return { kind: 'none', status: code };
}

/**
 * 쌓을 때 함수명이 겹치지 않게 한다.
 * 도메인이 달라도 L1/L2 는 api 파일에 함수가 나란히 export 되고 훅 이름도 겹치므로 전체에서 유일해야 한다.
 * 겹치면 도메인 이름을 붙이고 (getGrade → getGradeRegularTest), 그래도 겹치면 번호.
 * @param taken 이미 쌓여 있는 함수명
 */
export function uniqueFnNames(inputs: ApiInput[], taken: string[] = []): void {
  const used = new Set(taken);
  for (const input of inputs) {
    let name = input.fnName;
    if (used.has(name)) name = camelCase(`${input.fnName} ${input.domain}`);
    const base = name;
    for (let i = 2; used.has(name); i++) name = `${base}${i}`;
    if (name !== input.fnName) {
      // 이름에서 나온 타입 이름도 같이 바뀌도록 (스키마 이름이 없는 경우)
      if (input.typeName === `${pascalCase(input.fnName.replace(/^(get|fetch)(?=[A-Z])/, ''))}Response`)
        input.typeName = `${pascalCase(name.replace(/^(get|fetch)(?=[A-Z])/, ''))}Response`;
      input.fnName = name;
    }
    used.add(name);
  }
}

export interface ConvertResult {
  input: ApiInput;
  /** 변환하며 알게 된 주의점 */
  notes: string[];
}

/** API 하나 → 입력값 */
export interface ConvertOptions {
  /** 공통 응답 래퍼 키 (예: data). 응답 스키마 최상위에 이 키가 있을 때만 적용 */
  unwrapKey?: string;
}

export function toApiInput(doc: OpenApiDoc, op: Operation, base: ApiInput = defaultApiInput(), opts: ConvertOptions = {}): ConvertResult {
  const raw = doc.raw;
  const notes: string[] = [];
  const names = namesFromOperationId(op.operationId);
  const isQueryLike = op.method === 'GET' || (op.method === 'POST' && /조회|목록|검색|search|list|find|query/i.test(`${op.summary} ${names.fn ?? ''}`));
  const purpose = isQueryLike ? 'query' : 'mutation';

  let fnName = names.fn ?? suggestFnName(op.path, op.method, purpose === 'mutation');
  if (JS_RESERVED.has(fnName)) fnName = suggestFnName(op.path, op.method, purpose === 'mutation');
  const afterPrefix = op.path.slice(doc.commonPrefix.length).split('/').filter((s) => s && !s.startsWith('{'));
  const domain = names.domain ?? (camelCase(afterPrefix[0] ?? '') || 'common');

  // 파라미터 (path 레벨 + operation 레벨, 같은 이름은 operation 우선)
  const merged = new Map<string, Json>();
  for (const p0 of [...op.pathLevelParams, ...(op.node.parameters ?? [])]) {
    const p = deref(raw, p0).schema;
    if (p?.name) merged.set(`${p.in}:${p.name}`, p);
  }
  const params = [];
  let body2: Json; // Swagger 2.0 body 파라미터
  for (const p of merged.values()) {
    if (p.in === 'body') {
      body2 = p.schema;
      continue;
    }
    if (p.in !== 'path' && p.in !== 'query') {
      notes.push(`${p.in} 파라미터 "${p.name}" 는 생성 코드에 넣지 않습니다 (공통 헤더 · 쿠키로 처리).`);
      continue;
    }
    if (!isIdent(p.name)) notes.push(`파라미터 이름 "${p.name}" 은(는) 식별자가 아니라 이름을 바꿔야 합니다.`);
    params.push(
      emptyParam({
        name: p.name,
        in: p.in,
        type: paramType(raw, p),
        required: p.in === 'path' ? true : !!p.required,
        desc: String(p.description ?? '').replace(/\s+/g, ' ').trim(),
      }),
    );
  }
  const query = params.filter((p) => p.in === 'query').map((p) => `${p.name}={${p.name}}`);
  const url = `${op.method} ${op.path}${query.length ? `?${query.join('&')}` : ''}`;

  // 요청 본문
  let bodyExample = '';
  let bodySource: SchemaSource | undefined;
  const rb = op.node.requestBody ? deref(raw, op.node.requestBody).schema : undefined;
  const bodyContent = rb ? jsonContent(rb.content) : body2 ? { schema: body2, kind: 'json' as const } : { kind: 'none' as const };
  if (bodyContent.kind === 'json' && bodyContent.schema) {
    const shape = schemaToShape(raw, bodyContent.schema);
    bodyExample = JSON.stringify(exampleFromShape(shape), null, 2);
    bodySource = { example: bodyExample, shape };
  } else if (bodyContent.kind === 'form') notes.push('파일 업로드(multipart/form) 본문은 자동 생성하지 않습니다. 생성 후 FormData 로 바꿔 주세요.');

  // 응답
  const res = successResponse(raw, op);
  let responseExample = '';
  let responseKind: ApiInput['responseKind'] = 'auto';
  let typeName = '';
  let unwrapKey = '';
  let respSource: SchemaSource | undefined;
  if (res.kind === 'json' && res.schema) {
    const { name } = deref(raw, res.schema);
    const shape = schemaToShape(raw, res.schema);
    // 루트가 배열이면 요소 스키마 이름
    const itemRef = res.schema.items?.$ref ?? deref(raw, res.schema).schema?.items?.$ref;
    typeName = typeNameOf(name ?? (itemRef ? refName(itemRef) : ''));
    responseExample = JSON.stringify(exampleFromShape(shape), null, 2);
    respSource = { example: responseExample, shape };
    responseKind = 'json';
    // 스키마 이름이 없는 인라인 객체 응답은 XxxResponse
    const rootObj = shape.kind === 'object' || (shape.kind === 'array' && shape.item.kind === 'object');
    if (!typeName && rootObj) typeName = `${pascalCase(fnName.replace(/^(get|fetch)(?=[A-Z])/, ''))}Response`;
    const wk = opts.unwrapKey?.trim();
    if (wk && shape.kind === 'object' && shape.fields.some((f) => f.key === wk)) {
      unwrapKey = wk;
      // 래퍼 안쪽 스키마 이름을 타입 이름으로
      const inner = shape.fields.find((f) => f.key === wk)!.shape;
      const innerObj = inner.kind === 'union' ? inner.options.find((o) => o.kind !== 'null') : inner;
      const n = innerObj?.kind === 'object' ? innerObj.name : innerObj?.kind === 'array' && innerObj.item.kind === 'object' ? innerObj.item.name : undefined;
      typeName = n ?? '';
    }
  } else if (res.kind === 'text') {
    responseKind = 'text';
    responseExample = 'string';
  } else if (purpose === 'mutation') responseKind = 'void';
  else notes.push('응답 스키마가 없어 응답 타입이 unknown 으로 생성됩니다. 실제 응답을 예시 칸에 붙여 넣으세요.');

  if (op.deprecated) notes.push('Swagger 에서 deprecated(사용 중단) 로 표시된 API 입니다.');

  const desc = [op.summary, op.description && op.description !== op.summary ? op.description : ''].filter(Boolean).join(' — ').replace(/\s+/g, ' ').trim();

  const input: ApiInput = {
    ...base,
    url,
    method: op.method,
    purpose,
    domain,
    fnName,
    hookName: '',
    description: desc,
    params,
    enabledBy: '',
    invalidateKeys: '',
    typeName,
    responseKind,
    responseExample,
    unwrapKey,
    bodyExample,
    schema: { response: respSource, body: bodySource, from: op.key },
  };
  return { input, notes };
}
