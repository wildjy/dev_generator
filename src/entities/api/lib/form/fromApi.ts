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
import { isEnglish, isFieldsParam, koLabel } from '../koLabel';
import { dayParam, isDelayParam } from '../period';
import { isOffsetParam, isPageParam, isPagingParam, isSizeParam } from '../uiPlan';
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

/** 라벨로 쓸 수 있는 길이 — 넘치는 설명은 첫 마디만, 그래도 길면 이름 */
const LABEL_MAX = 30;
const cleanLabel = (desc: string | undefined, name: string, options: readonly unknown[] = []) => (isEnglish(desc) && koLabel(name, desc, options)) || docLabel(desc, name);
const docLabel = (desc: string | undefined, name: string) => {
  const text = (desc ?? '').replace(/\s*\(.*\)\s*\.?\s*$/, '').trim();
  if (text.length <= LABEL_MAX) return text || name;
  const head = text.split(/[;\n]|[.,。]\s|\s[—-]\s/)[0].trim();
  return head && head.length <= LABEL_MAX ? head : name;
};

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
    label: cleanLabel(desc, name, options),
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

/** 이름 바탕 — createProduct → CreateProduct, fetchProducts → ProductsSearch */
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
  if (!p.required || p.type.endsWith('[]')) return '';
  if (isOffsetParam(p.name)) return '0';
  if (!isPagingParam(p.name)) return '';
  if (p.enum?.length) return String(p.enum[0]);
  if (isPageParam(p.name)) return api.infiniteStart?.trim() || (/0\s*부터/.test(p.desc) ? '0' : '1');
  return isSizeParam(p.name) ? '20' : '';
}

/** 검색 조건이 아닌 선택 값 — 개발용 응답 지연 · 응답 필드 고르기. 필요하면 2단계 "+ 추가" 로 넣는다 */
const notCondition = (p: Pick<ParamRow, 'name' | 'type' | 'desc' | 'required'>) => isDelayParam(p) || isFieldsParam(p);

/** ApiInput → 폼 입력 (필드 · 고정 값 · 종류 · 이름) */
export function formFromApi(api: ApiInput): Pick<FormInput, 'api' | 'kind' | 'name' | 'description' | 'fields' | 'fixed'> {
  const kind: FormKind = api.purpose === 'query' ? 'search' : 'form';
  const fields: FormField[] = [];
  const fixed: FixedValue[] = [];
  // 본문 필드와 이름이 같은 경로 파라미터는 생성 함수가 바꾼 이름(currentXxx)으로 받는다 — 입력칸 이름도 그것으로
  const renamed = buildSpec(api, defaultApiSettings(), 4).pathRenamed ?? {};
  for (const p of api.params) {
    if (!p.name.trim()) continue;
    if (kind === 'search' && notCondition(p)) continue;
    const options = (p.enum ?? []).map(String);
    const day = kind === 'search' && p.in !== 'path' ? dayParam(p) : null;
    fields.push(
      emptyField({
        name: (p.in === 'path' && renamed[p.name.trim()]) || p.name,
        // 한국어 설명은 그대로 라벨로, 영어 문장이면 "수정일 시작" 처럼 짧게
        label: day && isEnglish(p.desc) ? day.label : cleanLabel(p.desc, p.name, options),
        type: p.type,
        control: day ? 'date' : controlFor(p.type, p.name, options, p.rules ?? {}),
        ...(day?.sendAs ? { sendAs: day.sendAs } : {}),
        in: p.in,
        // 무엇을 고치고 지울지는 화면이 이미 안다 — 사용자에게 입력받지 않는다
        ...(kind === 'form' && p.in === 'path' ? { fromProps: true } : {}),
        required: p.required,
        defaultValue: p.type === 'boolean' ? 'false' : pagingDefault(p, api),
        options: options.join(', '),
        // 시각으로 바꿔 보내는 칸은 날짜만 고른다 — 시각의 길이 · 패턴 규칙은 걸지 않는다
        rules: day?.sendAs ? { format: 'date-time' } : { ...(p.rules ?? {}) },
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
            if (kind === 'search' && notCondition({ name: f.key, type: row.type, desc: f.desc ?? '', required: row.required })) continue;
            const day = kind === 'search' ? dayParam({ name: f.key, type: row.type, desc: f.desc ?? '', enum: row.options ? [row.options] : undefined, rules: row.rules }) : null;
            if (day) Object.assign(row, { control: 'date' }, day.sendAs ? { sendAs: day.sendAs } : {}, isEnglish(f.desc) ? { label: day.label } : {});
            if (kind === 'search' && row.required && (isPagingParam(f.key) || isOffsetParam(f.key)) && ['string', 'number'].includes(typeof ex))
              // Swagger 구조로 만든 예시는 모두 0 — 크기 0 · 1부터 세는 서버의 0쪽을 요청하지 않게 (붙여 넣은 예시의 page: 0 은 그대로)
              row.defaultValue = isSizeParam(f.key) && !Number(ex) ? '20' : isPageParam(f.key) && ex === 0 && api.schema?.body && !/0\s*부터/.test(f.desc ?? '') ? '1' : String(ex);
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

/** 영어 설명을 그대로 붙이던 예전 라벨인지 — 손대지 않은 라벨만 새 라벨로 바꾼다 */
export const isRawLabel = (label: string, desc: string | undefined, name: string): boolean =>
  isEnglish(desc) && [(desc ?? '').replace(/\s*\(.*\)\s*$/, '').trim(), docLabel(desc, name)].includes(label);

/** 요청 값의 문서 설명 (위치:이름 → 설명) */
function descsOf(api: ApiInput): Map<string, string> {
  const out = new Map(api.params.map((p) => [`${p.in}:${p.name.trim()}`, p.desc ?? '']));
  const shape = api.bodyExample.trim() ? schemaShape(api.schema?.body, api.bodyExample) : undefined;
  if (shape?.kind !== 'object') return out;
  for (const f of shape.fields) {
    out.set(`body:${f.key}`, f.desc ?? '');
    const s = unwrapNull(f.shape).shape;
    if (s.kind === 'object') for (const c of s.fields) out.set(`body:${f.key}.${c.key}`, c.desc ?? '');
  }
  return out;
}

/**
 * 예전에 저장한 입력의 영어 설명 라벨을 새 규칙으로 — 직접 고친 라벨은 그대로 (바뀐 것이 없으면 받은 것 그대로).
 * 라벨을 손대지 않은 칸은 그때 몰랐던 것도 따라간다: 기간 글자 칸 → 날짜 칸, 조건이 아닌 칸(지연 · 응답 필드 고르기)은 뺀다
 */
export function refreshFormLabels(form: FormInput): FormInput {
  if (!form.api) return form;
  const descs = descsOf(form.api);
  const descOf = (f: FormField) => descs.get(`${f.in}:${f.name.trim()}`) ?? '';
  const auto1 = (f: FormField) => cleanLabel(descOf(f), f.name.trim());
  const unwanted = (f: FormField) => form.kind === 'search' && !!descOf(f) && !f.defaultValue.trim() && notCondition({ name: f.name.trim(), type: f.type, desc: descOf(f), required: f.required });
  // 조건이 아닌 칸은 자동 라벨(한국어로 바뀐 것 포함)이면 손대지 않은 것으로 본다
  const stale = (f: FormField) => isRawLabel(f.label, descOf(f), f.name.trim()) || (unwanted(f) && f.label === auto1(f));
  if (!form.fields.some(stale)) return form;
  const auto = formFromApi(form.api).fields;
  let changed = false;
  const fields = form.fields.flatMap((f) => {
    if (!stale(f)) return [f];
    const n = auto.find((x) => x.in === f.in && x.name.trim() === f.name.trim());
    if (!n && unwanted(f)) {
      changed = true;
      return [];
    }
    if (!n || n.label === f.label) return [f];
    changed = true;
    const toDay = n.control === 'date' && f.control === 'text' && !f.defaultValue.trim() && !f.options.trim();
    return [{ ...f, label: n.label, ...(toDay ? { control: n.control, rules: n.rules, ...(n.sendAs ? { sendAs: n.sendAs } : {}) } : {}) }];
  });
  return changed ? { ...form, fields } : form;
}

/**
 * 1단계에서 API 정보가 바뀌었을 때 폼 입력을 맞춘다 — 다듬은 입력칸은 지키고, 새로 생긴 값은 더하고, 없어진 값은 뺀다.
 * (사용자가 뺀 입력칸은 되살리지 않는다. 입력 폼이 통째로 비어 있으면 새로 채운다)
 */
export function mergeFormApi(saved: FormInput, api: ApiInput): FormInput {
  const cur = refreshFormLabels(saved);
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
