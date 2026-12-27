/**
 * 1단계에서 쌓은 API(ApiInput) → 폼 필드.
 * 경로 · 쿼리 파라미터, 요청 본문(예시 · Swagger 스키마)의 원시 값 · 원시 값 배열 · 한 단계 중첩 객체가 입력칸이 되고,
 * 그 밖의 본문 값(객체 배열 · 깊은 중첩 · 모르는 값)은 예시 값 그대로 보내는 고정 값이 된다.
 */
import type { ApiInput, ParamRow } from '../../model/types';
import type { Shape, ValueRules } from '../../model/shape';
import { buildSpec } from '../../model/spec';
import { defaultApiSettings } from '../../model/defaults';
import { infer, parseExample } from '../inferType';
import { pascalCase } from '../naming';
import { isFileType, schemaShape, usesFormData } from '../params';
import { isPageParam, isPagingParam, isSizeParam } from '../uiPlan';
import { emptyField } from '../../model/form.defaults';
import type { Control, FieldType, FixedValue, FormField, FormInput, FormKind } from '../../model/form.types';

/** null 을 뺀 모양과 null 가능 여부 */
function unwrapNull(s: Shape): { shape: Shape; nullable: boolean } {
  if (s.kind !== 'union') return { shape: s, nullable: false };
  const rest = s.options.filter((o) => o.kind !== 'null');
  const nullable = rest.length < s.options.length;
  if (rest.length === 1) return { shape: rest[0], nullable };
  // string | number 같은 유니온은 문자열 입력으로
  if (rest.every((o) => o.kind === 'prim')) return { shape: { kind: 'prim', t: rest.some((o) => o.kind === 'prim' && o.t === 'string') ? 'string' : (rest[0] as Extract<Shape, { kind: 'prim' }>).t }, nullable };
  return { shape: s, nullable };
}

const cleanLabel = (desc: string | undefined, name: string) => (desc ?? '').replace(/\s*\(.*\)\s*$/, '').trim() || name;

/** 원시 값 · 원시 값 배열이면 { type, options, rules } */
function valueOf(s: Shape): { type: FieldType; options: (string | number | boolean)[]; rules: ValueRules } | undefined {
  if (s.kind === 'prim') return { type: s.t, options: s.enum ?? [], rules: s.rules ?? {} };
  if (s.kind === 'array') {
    const item = unwrapNull(s.item).shape;
    if (item.kind === 'prim' && item.t !== 'boolean')
      return { type: item.t === 'number' ? 'number[]' : 'string[]', options: item.enum ?? [], rules: { ...(item.rules ?? {}), ...(s.rules ?? {}) } };
  }
  return undefined;
}

/** 비밀번호 이름 — password · newPassword · passwordConfirm · user.pwd (passwordHint · passwordUpdatedAt 은 아님) */
const SECRET = /(^|[a-z._])(password|passwd|pwd|passcode)(Confirm|Confirmation|Check|Again|Repeat|\d)?$/i;

/** 입력칸 종류 추천 */
export function controlFor(type: FieldType, name: string, options: unknown[], rules: ValueRules): Control {
  if (isFileType(type)) return 'file';
  if (type === 'boolean') return 'checkbox';
  if (type.endsWith('[]')) return options.length ? 'checks' : 'list';
  if (options.length) return 'select';
  if (rules.format === 'date') return 'date';
  if (type === 'number') return 'number';
  if (rules.format === 'password' || SECRET.test(name)) return 'password';
  if ((rules.maxLength ?? 0) > 200 || /description|content|memo|comment|note|body|detail/i.test(name)) return 'textarea';
  return 'text';
}

const fieldFrom = (name: string, s: Shape, required: boolean, nullable: boolean, desc: string | undefined, where: FormField['in']): FormField | undefined => {
  const v = valueOf(s);
  if (!v) return undefined;
  const options = v.options.filter((o) => typeof o !== 'boolean').map(String);
  return emptyField({
    name,
    label: cleanLabel(desc, name),
    type: v.type,
    control: controlFor(v.type, name, options, v.rules),
    in: where,
    required,
    nullable,
    defaultValue: v.type === 'boolean' ? 'false' : '',
    options: options.join(', '),
    rules: v.rules,
  });
};

/** 예시 JSON 에서 키의 값 (없으면 undefined) */
const pick = (obj: unknown, key: string): unknown => (obj && typeof obj === 'object' && !Array.isArray(obj) ? (obj as Record<string, unknown>)[key] : undefined);

/** 이름 바탕 — createProduct → CreateProduct, getProducts → ProductsSearch */
export function formBaseName(api: ApiInput, kind: FormKind): string {
  const fn = pascalCase(api.fnName) || 'Api';
  if (kind !== 'search') return fn;
  // 동사만 있는 이름(search · list)은 도메인으로 — ProductSearch
  const rest = fn.replace(/^(Get|Fetch|Search|Find|List|Query)(?=[A-Z]|$)/, '');
  return `${rest || pascalCase(api.domain) || fn}Search`;
}

/** 입력칸이 없는 조회(목록) 이름 — getRegions → RegionList, getCategoryList → CategoryList */
export function listBaseName(api: ApiInput): string {
  const fn = pascalCase(api.fnName) || 'Api';
  const rest = fn.replace(/^(Get|Fetch|Search|Find|List|Query)(?=[A-Z]|$)/, '') || pascalCase(api.domain) || fn;
  if (/List$/.test(rest)) return rest;
  // 단수형 — Categories → Category, Statuses · Boxes → Status · Box, Regions → Region (Address 는 그대로)
  const one = /[a-z]ies$/.test(rest) ? rest.replace(/ies$/, 'y') : /(?:s|x|z|ch|sh)es$/.test(rest) ? rest.replace(/es$/, '') : /(?<![su])s$/.test(rest) ? rest.slice(0, -1) : rest;
  return `${one}List`;
}

/**
 * 필수인 페이지 · 크기 · 정렬의 기본값 — 3단계 검색 화면은 이 칸들을 그리지 않으므로, 비어 있으면 검증에 걸려 검색이 안내 없이 막힌다.
 * (선택 값은 비워 두면 요청에서 빠지므로 그대로)
 */
function pagingDefault(p: ParamRow, api: ApiInput): string {
  if (!p.required || p.type.endsWith('[]') || !isPagingParam(p.name)) return '';
  if (p.enum?.length) return String(p.enum[0]);
  if (isPageParam(p.name)) return api.infiniteStart?.trim() || (/0\s*부터/.test(p.desc) ? '0' : '1');
  return isSizeParam(p.name) ? '20' : '';
}

/** ApiInput → 폼 입력 (필드 · 고정 값 · 종류 · 이름) */
export function formFromApi(api: ApiInput): Pick<FormInput, 'api' | 'kind' | 'name' | 'description' | 'fields' | 'fixed'> {
  const kind: FormKind = api.purpose === 'query' ? 'search' : 'form';
  const fields: FormField[] = [];
  const fixed: FixedValue[] = [];
  // 본문 필드와 이름이 같은 경로 파라미터는 생성 함수가 바꾼 이름(currentXxx)으로 받는다 — 입력칸 이름도 그것으로
  const renamed = buildSpec(api, defaultApiSettings(), 4).pathRenamed ?? {};
  for (const p of api.params) {
    if (!p.name.trim()) continue;
    const options = (p.enum ?? []).map(String);
    fields.push(
      emptyField({
        name: (p.in === 'path' && renamed[p.name.trim()]) || p.name,
        label: cleanLabel(p.desc, p.name),
        type: p.type,
        control: controlFor(p.type, p.name, options, p.rules ?? {}),
        in: p.in,
        // 무엇을 고치고 지울지는 화면이 이미 안다 — 사용자에게 입력받지 않는다
        ...(kind === 'form' && p.in === 'path' ? { fromProps: true } : {}),
        required: p.required,
        defaultValue: p.type === 'boolean' ? 'false' : pagingDefault(p, api),
        options: options.join(', '),
        rules: { ...(p.rules ?? {}) },
      }),
    );
  }
  // 본문 예시가 있으면 예시 · 스키마의 필드 (예시가 있으면 body 위치 파라미터 행은 1단계도 무시한다)
  if (api.method !== 'GET' && api.bodyExample.trim() && !usesFormData(api)) {
    const pr = parseExample(api.bodyExample);
    if (pr.ok) {
      const shape = schemaShape(api.schema?.body, api.bodyExample) ?? infer(pr.value);
      const bodyFields = fields.filter((f) => f.in === 'body');
      for (const f of bodyFields) fields.splice(fields.indexOf(f), 1);
      if (shape.kind === 'object') {
        for (const f of shape.fields) {
          const { shape: s, nullable } = unwrapNull(f.shape);
          const row = fieldFrom(f.key, s, !f.optional, nullable, f.desc, 'body');
          if (row) {
            // 본문의 필수 페이지 · 크기 · 정렬도 검색 화면에 그리지 않으므로 예시 값으로 채운다
            const ex = pick(pr.value, f.key);
            if (kind === 'search' && row.required && isPagingParam(f.key) && ['string', 'number'].includes(typeof ex)) row.defaultValue = String(ex);
            fields.push(row);
            continue;
          }
          // 필수 · 원시 값만 가진 객체는 한 단계 펼친다 (address.city)
          if (s.kind === 'object' && !f.optional && !nullable && s.fields.length && s.fields.every((c) => valueOf(unwrapNull(c.shape).shape))) {
            for (const c of s.fields) {
              const u = unwrapNull(c.shape);
              const child = fieldFrom(`${f.key}.${c.key}`, u.shape, !c.optional, u.nullable, c.desc ?? c.key, 'body');
              if (child) fields.push(child);
            }
            continue;
          }
          const ex = pick(pr.value, f.key);
          if (!f.optional || ex !== undefined) fixed.push({ name: f.key, json: JSON.stringify(ex ?? null) });
        }
      }
    }
  }
  const name = kind === 'search' && !fields.length ? listBaseName(api) : formBaseName(api, kind);
  return { api, kind, name, description: api.description, fields, fixed };
}

/**
 * 1단계에서 API 정보가 바뀌었을 때 폼 입력을 맞춘다 — 다듬은 입력칸은 지키고, 새로 생긴 값은 더하고, 없어진 값은 뺀다.
 * (사용자가 뺀 입력칸은 되살리지 않는다. 입력 폼이 통째로 비어 있으면 새로 채운다)
 */
export function mergeFormApi(cur: FormInput, api: ApiInput): FormInput {
  const after = formFromApi(api);
  if (!cur.api || cur.kind !== after.kind) return { ...cur, api };
  if (cur.kind === 'form' && !cur.fields.length && !cur.fixed.length) return { ...cur, api, fields: after.fields, fixed: after.fixed };
  const before = formFromApi(cur.api);
  const key = (f: FormField) => `${f.in}:${f.name.trim()}`;
  const [oldKeys, newKeys] = [new Set(before.fields.map(key)), new Set(after.fields.map(key))];
  // 파일 ↔ 글자로 바뀐 칸은 다듬은 라벨 · 필수만 지키고 타입 · 입력칸 종류 · 규칙은 새것으로
  const fileChanged = (f: FormField) => {
    const n = after.fields.find((x) => key(x) === key(f));
    return n && isFileType(n.type) !== isFileType(f.type) ? { ...n, id: f.id, label: f.label, required: f.required } : f;
  };
  const kept = cur.fields.filter((f) => !oldKeys.has(key(f)) || newKeys.has(key(f))).map(fileChanged);
  const names = new Set(kept.map((f) => f.name.trim()));
  const [oldFixed, newFixed] = [new Set(before.fixed.map((x) => x.name)), new Set(after.fixed.map((x) => x.name))];
  return {
    ...cur,
    api,
    // 이름을 손대지 않았으면 이름도 새것으로 (조건 없는 목록 ↔ 검색)
    name: cur.name === before.name ? after.name : cur.name,
    fields: [...kept, ...after.fields.filter((f) => !oldKeys.has(key(f)) && !names.has(f.name.trim()))],
    fixed: [...cur.fixed.filter((x) => !oldFixed.has(x.name) || newFixed.has(x.name)), ...after.fixed.filter((x) => !oldFixed.has(x.name) && !cur.fixed.some((y) => y.name === x.name))],
  };
}

/** 입력칸이 되지 못한 본문 값의 모양 (안내 문구) */
export function fixedReason(json: string): string {
  const v: unknown = JSON.parse(json);
  if (Array.isArray(v)) return !v.length ? '빈 배열' : v.some((x) => x && typeof x === 'object' && !Array.isArray(x)) ? '객체 목록' : '입력칸이 없는 목록';
  if (v && typeof v === 'object') return Object.keys(v).length ? '중첩 객체' : '빈 객체';
  return v === null ? '값 모양을 모름' : '입력칸이 없는 값';
}
