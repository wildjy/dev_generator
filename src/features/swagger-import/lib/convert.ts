/** API(Operation) 하나 → 입력값(ApiInput) — 파라미터 · 요청 본문 · 응답 스키마 · 이름 */
import { acceptTokens, type ApiInput, camelCase, isFileType, type Shape, unwrap, wrapperKeyOf, defaultApiInput, emptyParam, isIdent, parseUrl, type ParamRow, type ParamType, pascalCase, type SchemaSource, suggestFnName, suggestPurpose } from '@/entities/api';
import { FILE_MEDIA } from '@/shared/lib/media';
import type { ConvertOptions, ConvertResult, Json, OpenApiDoc, Operation } from '../model/types';
import { JS_RESERVED } from '../model/constants';
import { deref, exampleFromShape, refName, rulesOf, schemaToShape, typeNameOf, typeOfSchema } from './schema';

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

/** 파라미터의 값 제약 · 선택지 (Swagger 2.0 은 파라미터에 직접, 3.x 는 schema 안에) */
/** 원시 값(또는 원시 값 배열) → 입력칸 글자 (배열은 쉼표로). 객체 등은 undefined */
function exampleText(v: unknown): string | undefined {
  if (Array.isArray(v)) return v.length && v.every((x) => ['string', 'number', 'boolean'].includes(typeof x)) ? v.map(String).join(', ') : undefined;
  return ['string', 'number', 'boolean'].includes(typeof v) ? String(v) : undefined;
}

function paramExtras(doc: Json, p: Json): Pick<ParamRow, 'rules' | 'enum' | 'example'> {
  const schema = deref(doc, p.schema ?? p).schema ?? {};
  const t = typeOfSchema(schema);
  const rules = rulesOf(schema, t);
  const item = t === 'array' ? (deref(doc, schema.items ?? p.items ?? {}).schema ?? {}) : schema;
  const en = Array.isArray(item.enum) ? item.enum.filter((v: unknown) => typeof v === 'string' || typeof v === 'number') : [];
  // 문서의 예시 값 — 파라미터 example · examples(첫 값) · x-example(Swagger 2.0) · 스키마 example · default · 배열 항목 example 순
  const examples = p.examples && typeof p.examples === 'object' ? Object.values(p.examples as Record<string, Json>).map((x) => deref(doc, x).schema?.value) : [];
  const example = [p.example, ...examples, p['x-example'], schema.example, schema.default, t === 'array' && item.example !== undefined ? [item.example] : undefined]
    .map(exampleText)
    .find((x) => x !== undefined && x !== '');
  return { ...(rules ? { rules } : {}), ...(en.length ? { enum: en } : {}), ...(example !== undefined ? { example } : {}) };
}

/** operationId (예: ProductController_getList) → { domain, fn } */
function namesFromOperationId(id: string): { domain?: string; fn?: string } {
  if (!id) return {};
  const m = /^(.*?)(?:Controller)?_(.+)$/.exec(id);
  const fn = camelCase(m ? m[2] : id);
  const domain = m ? camelCase(m[1]) : undefined;
  return { domain: domain && isIdent(domain) ? domain : undefined, fn: fn && isIdent(fn) ? fn : undefined };
}

/** 스키마가 바이너리인가 — 3.x `type: string, format: binary|byte` · 2.0 `type: file` */
const isBinarySchema = (s: Json | undefined) => !!s && (s.type === 'file' || (s.type === 'string' && (s.format === 'binary' || s.format === 'byte')));

type BodyKind = 'json' | 'text' | 'form' | 'file' | 'none';

/** 요청 본문 / 응답의 JSON 스키마 */
function jsonContent(content: Json): { schema?: Json; kind: BodyKind; encoding?: Json } {
  if (!content || typeof content !== 'object') return { kind: 'none' };
  const types = Object.keys(content);
  const json = types.find((t) => /json/i.test(t)) ?? (types.includes('*/*') && !isBinarySchema(content['*/*']?.schema) ? '*/*' : undefined);
  if (json) return { schema: content[json]?.schema, kind: 'json' };
  const form = types.find((t) => /multipart/i.test(t)) ?? types.find((t) => /form-urlencoded/i.test(t));
  if (form) return { kind: 'form', schema: content[form]?.schema, encoding: content[form]?.encoding };
  if (types.some((t) => /^text\//i.test(t))) return { kind: 'text' };
  if (types.some((t) => FILE_MEDIA.test(t) || isBinarySchema(content[t]?.schema))) return { kind: 'file' };
  return { kind: 'none' };
}

/**
 * multipart 본문의 속성 → body 위치 파라미터 행 (파일이 하나라도 있을 때만 — 없으면 null).
 * 파일 = format: binary 문자열 (배열이면 File[]), encoding.contentType 은 받을 형식(accept)으로. 객체 속성은 행으로 만들 수 없어 이름만 돌려준다
 */
function formRows(doc: Json, schema: Json, encoding: Json): { rows: ParamRow[]; skipped: string[] } | null {
  const shape = schemaToShape(doc, schema);
  if (shape.kind !== 'object') return null;
  const rows: ParamRow[] = [];
  const skipped: string[] = [];
  const bare = (s: Shape) => unwrap(s).shape;
  for (const f of shape.fields) {
    const own = bare(f.shape);
    const many = own.kind === 'array';
    const one = many ? bare(own.item) : own;
    if (one.kind !== 'prim' || (many && one.t === 'boolean')) {
      skipped.push(f.key);
      continue;
    }
    const { format, ...rest } = { ...(one.rules ?? {}), ...(many ? (own.rules ?? {}) : {}) };
    const isFile = one.rules?.format === 'binary';
    const contentType = encoding?.[f.key]?.contentType;
    const accept = isFile && typeof contentType === 'string' ? acceptTokens(contentType).filter((t) => t !== 'application/octet-stream').join(',') : '';
    const rules = isFile ? { ...(rest.minItems !== undefined ? { minItems: rest.minItems } : {}), ...(rest.maxItems !== undefined ? { maxItems: rest.maxItems } : {}), ...(accept ? { accept } : {}) } : { ...rest, ...(format ? { format } : {}) };
    const options = (one.enum ?? []).filter((v): v is string | number => typeof v !== 'boolean');
    rows.push(
      emptyParam({
        name: f.key,
        in: 'body',
        type: `${isFile ? 'File' : one.t}${many ? '[]' : ''}` as ParamType,
        required: !f.optional,
        desc: (f.desc ?? '').replace(/\s+/g, ' ').trim(),
        ...(Object.keys(rules).length ? { rules } : {}),
        ...(options.length ? { enum: options } : {}),
      }),
    );
  }
  return rows.some((r) => isFileType(r.type)) ? { rows, skipped } : null;
}

/** 2xx 응답 하나 고르기 */
function successResponse(doc: Json, op: Operation): { schema?: Json; kind: BodyKind; status?: string } {
  const res = op.node.responses ?? {};
  const code = ['200', '201', '202', '203', '206', '2XX', '2xx', 'default'].find((c) => res[c]) ?? Object.keys(res).find((c) => /^2/.test(c));
  if (!code) return { kind: 'none' };
  const r = deref(doc, res[code]).schema ?? {};
  if (r.content) return { ...jsonContent(r.content), status: code };
  // Swagger 2.0 — type: file 이거나 produces 가 파일 형식뿐이면 파일 (스키마 없이 produces 만 적은 문서도)
  const produces: string[] = op.node.produces ?? doc.produces ?? [];
  const fileOnly = produces.length > 0 && produces.every((t) => FILE_MEDIA.test(t));
  if (r.schema) {
    const sch = deref(doc, r.schema).schema;
    if (isBinarySchema(sch) || fileOnly) return { kind: 'file', status: code };
    return { schema: r.schema, kind: 'json', status: code };
  }
  if (fileOnly) return { kind: 'file', status: code };
  return { kind: 'none', status: code };
}

/** 문서에서 찾은 공통 응답 감싸개 — 객체 응답의 절반 이상이 같은 키의 감싸개일 때 */
export interface DocWrapper {
  key: string;
  /** 그 감싸개인 응답 수 / 객체 응답 수 */
  count: number;
  total: number;
}

export function detectWrapper(doc: OpenApiDoc): DocWrapper | null {
  const counts = new Map<string, number>();
  let total = 0;
  for (const op of doc.ops) {
    const res = successResponse(doc.raw, op);
    if (res.kind !== 'json' || !res.schema) continue;
    const shape = schemaToShape(doc.raw, res.schema);
    if (shape.kind !== 'object') continue;
    total++;
    const key = wrapperKeyOf(shape);
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const [key, count] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? [];
  return key && count * 2 >= total ? { key, count, total } : null;
}

/** 연결 설정의 래퍼 칸 → 쓸 키 — 비우면 문서에서 찾은 감싸개, '-' 는 풀지 않음 */
export const resolveUnwrapKey = (set: string, found: DocWrapper | null): string => (set.trim() === '-' ? '' : set.trim() || found?.key || '');

/** 이 입력이 아직 그 API 인지 — 불러온 뒤 주소 · 메서드를 다른 API 로 고쳤으면 아니다 (출처 표시 schema.from 은 고쳐도 남는다) */
export const isInputOf = (input: ApiInput, op: Operation): boolean => input.schema?.from === op.key && input.method === op.method && parseUrl(input.url).path === op.path;

/** API 하나 → 입력값 */

export function toApiInput(doc: OpenApiDoc, op: Operation, base: ApiInput = defaultApiInput(), opts: ConvertOptions = {}): ConvertResult {
  const raw = doc.raw;
  const notes: string[] = [];
  const names = namesFromOperationId(op.operationId);
  const purpose = suggestPurpose(op.method, { path: op.path, fnName: names.fn, description: op.summary });

  const suggested = suggestFnName(op.path, op.method, purpose === 'mutation', doc.commonPrefix);
  let fnName = names.fn ?? suggested;
  // 조회 함수는 fetch 로 시작한다 (getList → fetchList). 동사뿐이면(get) 경로로 짓는다
  if (purpose === 'query') fnName = fnName.replace(/^get(?=[A-Z])/, 'fetch');
  if (JS_RESERVED.has(fnName) || (purpose === 'query' && /^(get|fetch)$/.test(fnName))) fnName = suggested;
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
  // Swagger 2.0 — 파일(type: file)이 있는 formData 파라미터는 body 행으로 (FormData 로 보낸다)
  const hasFile2 = [...merged.values()].some((p) => p.in === 'formData' && p.type === 'file');
  let formOnly = false;
  for (const p of merged.values()) {
    if (p.in === 'body') {
      body2 = p.schema;
      continue;
    }
    if (p.in === 'formData') {
      if (!hasFile2) formOnly = true;
      else params.push(emptyParam({ name: p.name, in: 'body', type: p.type === 'file' ? 'File' : paramType(raw, p), required: !!p.required, desc: String(p.description ?? '').replace(/\s+/g, ' ').trim(), ...(p.type === 'file' ? {} : paramExtras(raw, p)) }));
      if (hasFile2 && !isIdent(p.name)) notes.push(`파라미터 이름 "${p.name}" 은(는) 식별자가 아니라 이름을 바꿔야 합니다.`);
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
        ...paramExtras(raw, p),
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
  } else if (bodyContent.kind === 'form') {
    const form = bodyContent.schema ? formRows(raw, bodyContent.schema, bodyContent.encoding) : null;
    if (form) {
      params.push(...form.rows);
      for (const r of form.rows) if (!isIdent(r.name)) notes.push(`파라미터 이름 "${r.name}" 은(는) 식별자가 아니라 이름을 바꿔야 합니다.`);
      if (form.skipped.length) notes.push(`업로드 본문의 ${form.skipped.join(', ')} 은(는) 객체라 만들지 않았습니다 — 서버가 받는 방식(JSON 글자 · Blob)에 맞게 생성된 FormData 에 직접 더하세요.`);
    } else formOnly = true;
  }
  if (formOnly) notes.push('파일이 없는 폼 형식(form-urlencoded · multipart) 본문은 자동 생성하지 않습니다. JSON 으로도 받는 API 인지 확인하거나, 생성 후 URLSearchParams · FormData 로 바꿔 주세요.');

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
  } else if (res.kind === 'file') {
    // 이미지 · 파일 — Blob 으로 받고 화면은 <img> · 내려받기 링크
    responseKind = 'blob';
  } else if (purpose === 'mutation') responseKind = 'void';
  else if (res.kind === 'none' && res.status) {
    // 응답(200 · 204 · default …)은 적혀 있는데 본문(content · schema)이 없다 = OpenAPI 규칙상 본문 없음 (예: GET /user/logout)
    responseKind = 'void';
    notes.push(`문서의 응답 ${res.status} 에 본문 정의가 없어 응답 없음(void)으로 두었습니다. 실제로 값이 온다면 응답 예시를 붙여 넣고 응답 형식을 json 으로 바꾸세요.`);
  } else notes.push('응답 스키마가 없어 응답 타입이 unknown 으로 생성됩니다. 실제 응답을 예시 칸에 붙여 넣으세요.');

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
