/**
 * 1단계에서 쌓은 API(ApiInput) → 폼 필드.
 * 경로 · 쿼리 파라미터, 요청 본문(예시 · Swagger 스키마)의 원시 값 · 원시 값 배열 · 한 단계 중첩 객체가 입력칸이 되고,
 * 그 밖의 본문 값(객체 배열 · 깊은 중첩 · 모르는 값)은 예시 값 그대로 보내는 고정 값이 된다.
 */
import type { ApiInput } from '../../model/types';
import type { Shape, ValueRules } from '../../model/shape';
import { buildSpec } from '../../model/spec';
import { defaultApiSettings } from '../../model/defaults';
import { infer, parseExample } from '../inferType';
import { pascalCase } from '../naming';
import { schemaShape } from '../params';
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

/** 입력칸 종류 추천 */
export function controlFor(type: FieldType, name: string, options: unknown[], rules: ValueRules): Control {
  if (type === 'boolean') return 'checkbox';
  if (type.endsWith('[]')) return options.length ? 'checks' : 'list';
  if (options.length) return 'select';
  if (rules.format === 'date') return 'date';
  if (type === 'number') return 'number';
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
        required: p.required,
        defaultValue: p.type === 'boolean' ? 'false' : '',
        options: options.join(', '),
        rules: { ...(p.rules ?? {}) },
      }),
    );
  }
  // 본문 예시가 있으면 예시 · 스키마의 필드 (예시가 있으면 body 위치 파라미터 행은 1단계도 무시한다)
  if (api.method !== 'GET' && api.bodyExample.trim()) {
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
