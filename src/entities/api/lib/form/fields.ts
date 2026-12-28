/** 필드 정보 — 입력칸 값 타입 · 검증 후 값 타입 · 기본값 · 오류 문구 (생성 코드 조각의 재료) */
import { access, camelCase, isIdent, propKey } from '../naming';
import { acceptTokens, isFileType } from '../params';
import type { FormField, FormInput } from '../../model/form.types';
import { matchValues } from '../matchValues';

export interface FieldInfo {
  f: FormField;
  /** ['address', 'city'] */
  path: string[];
  /** 'address.city' */
  key: string;
  /** 지역 변수 바탕 (addressCity) */
  local: string;
  label: string;
  /** 선택지 (number 계열이면 숫자) */
  opts: (string | number)[];
  isNum: boolean;
  isArr: boolean;
  /** 파일 (File · File[]) — 폼 안에서는 File | null · File[] 그대로 */
  isFile: boolean;
  /** 비었을 때 보낼 값이 없는(선택) 필드 */
  optional: boolean;
  /** 입력칸 값 타입 (폼 안) */
  valueTs: string;
  /** 검증 후 값 타입 (요청에 넣는 값) */
  dataTs: string;
  /** 기본값 리터럴 */
  defaultLit: string;
  msg: Messages;
  /** 입력칸 조건 — 모두 맞을 때 보인다(show) · 필수다(require). 기준 칸이 숨을 수 있으면 그 칸의 조건도 함께 든다 */
  when?: { act: 'show' | 'require'; terms: { info: FieldInfo; values: string[] }[] };
}

export interface Messages {
  required: string;
  number: string;
  integer: string;
  min: string;
  max: string;
  minLength: string;
  maxLength: string;
  pattern: string;
  format: string;
  option: string;
  minItems: string;
  maxItems: string;
  accept: string;
  maxMb: string;
}

/** 받침 있으면 첫째, 없으면 둘째 (은/는 · 을/를) */
const josa = (word: string, a: string, b: string) => {
  const c = word.trim().charCodeAt(word.trim().length - 1);
  if (c >= 0xac00 && c <= 0xd7a3) return (c - 0xac00) % 28 ? a : b;
  return `${a.length === 1 ? `${a}(${b})` : a}`;
};
export const eun = (w: string) => `${w}${josa(w, '은', '는')}`;
const eul = (w: string) => `${w}${josa(w, '을', '를')}`;

const FORMAT_LABEL: Record<string, string> = { email: '이메일', uri: 'URL', url: 'URL', uuid: 'UUID', date: '날짜(YYYY-MM-DD)', 'date-time': '날짜 · 시간' };

function messages(f: FormField, label: string): Messages {
  const r = f.rules;
  const custom = f.message.trim();
  const m = (s: string) => custom || s;
  const choose = f.control === 'select' || f.control === 'radio' || f.control === 'checks' || isFileType(f.type);
  return {
    required: m(f.type.endsWith('[]') ? `${eul(label)} 하나 이상 ${choose ? '고르' : '입력하'}세요.` : `${eul(label)} ${choose ? '선택하' : '입력하'}세요.`),
    number: m(`${eun(label)} 숫자로 입력하세요.`),
    integer: m(`${eun(label)} 정수로 입력하세요.`),
    min: m(`${eun(label)} ${r.min} ${r.exclusiveMin ? '보다 커야' : '이상이어야'} 합니다.`),
    max: m(`${eun(label)} ${r.max} ${r.exclusiveMax ? '보다 작아야' : '이하여야'} 합니다.`),
    minLength: m(`${eun(label)} ${r.minLength}자 이상 입력하세요.`),
    maxLength: m(`${eun(label)} ${r.maxLength}자 이하로 입력하세요.`),
    pattern: m(`${label} 형식이 올바르지 않습니다.`),
    format: m(`${FORMAT_LABEL[sendsTime(f) ? 'date' : (r.format ?? '')] ?? label} 형식이 올바르지 않습니다.`),
    option: m(`${label}: 목록에 있는 값을 고르세요.`),
    minItems: m(`${eun(label)} ${r.minItems}개 이상이어야 합니다.`),
    maxItems: m(`${eun(label)} ${r.maxItems}개 이하여야 합니다.`),
    accept: m(`${eun(label)} ${acceptTokens(r.accept).join(' · ')} 형식만 올릴 수 있습니다.`),
    maxMb: m(`${eun(label)} 파일 하나에 ${r.maxMb}MB 이하여야 합니다.`),
  };
}

/** 검사하는 형식 — 정규식 (생성 코드에 그대로 들어간다) */
export const FORMAT_RE: Record<string, string> = {
  email: '/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/',
  uri: '/^[a-z][a-z\\d+.-]*:\\/\\/\\S+$/i',
  url: '/^[a-z][a-z\\d+.-]*:\\/\\/\\S+$/i',
  uuid: '/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i',
  date: '/^\\d{4}-\\d{2}-\\d{2}$/',
};
/** 날짜 칸이고 시각으로 바꿔 보내는 값 — 화면 · 주소에는 날짜 그대로 있다 */
export const sendsTime = (f: FormField) => f.control === 'date' && f.type === 'string' && !!f.sendAs;
export const formatRe = (f: FormField) => FORMAT_RE[sendsTime(f) ? 'date' : (f.rules.format ?? '')];
/** 요청에 넣는 식 — d 는 검증한 값의 식 */
export function sendExpr(i: FieldInfo, d: string): string {
  if (!sendsTime(i.f)) return d;
  const clock = i.f.sendAs!.startsWith('start') ? 'T00:00:00' : 'T23:59:59';
  const text = `\`\${${d}}${clock}\``;
  const v = i.f.sendAs!.endsWith('Local') ? text : `new Date(${text}).toISOString()`;
  return i.optional ? `${d} ? ${v} : ${i.f.nullable ? 'null' : 'undefined'}` : v;
}
/** 파일 하나의 규칙 — ok = 지키는 식, bad = 어기는 식 (file = File 식) */
export function fileRules(i: FieldInfo, file: string): { ok: string; bad: string; msg: string }[] {
  const { accept, maxMb } = i.f.rules;
  const tokens = acceptTokens(accept);
  const exts = tokens.filter((t) => t.startsWith('.')).map((t) => t.slice(1));
  const ok = [
    ...(exts.length ? [`/\\.(${exts.join('|')})$/i.test(${file}.name)`] : []),
    ...tokens.filter((t) => !t.startsWith('.')).map((t) => (t.endsWith('/*') ? `${file}.type.startsWith('${t.slice(0, -1)}')` : `${file}.type === '${t}'`)),
  ];
  const one = ok.length === 1 && !ok[0].includes('===');
  return [
    ...(ok.length ? [{ ok: ok.join(' || '), bad: one ? `!${ok[0]}` : `!(${ok.join(' || ')})`, msg: i.msg.accept }] : []),
    ...(maxMb !== undefined ? [{ ok: `${file}.size <= ${maxMb} * 1024 * 1024`, bad: `${file}.size > ${maxMb} * 1024 * 1024`, msg: i.msg.maxMb }] : []),
  ];
}
/** pattern 을 정규식 리터럴로 (슬래시는 이스케이프) */
export const patternRe = (p: string) => `/${p.replace(/\\?\//g, '\\/')}/`;

const lit = (v: string | number) => (typeof v === 'number' ? String(v) : `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`);
export const unionOf = (opts: (string | number)[]) => opts.map(lit).join(' | ');
export const litOf = lit;

/** 화면 안에서 쓰는 이름 — 같은 이름의 경로 값은 props 로 받을 수 없어 입력칸으로 둔다 */
const VIEW_NAMES = new Set(['values', 'errors', 'setField', 'submit', 'isPending', 'error', 'isDirty', 'screen', 'form', 'register', 'onSuccess', 'key', 'ref', 'data', 'initial', 'opened', 'refetch']);

/** 입력칸이 아니라 화면 props 로 받는 값인지 — 입력 폼의 경로 값만 */
export const isPropField = (input: Pick<FormInput, 'kind'>, f: FormField) => input.kind === 'form' && f.in === 'path' && !!f.fromProps && !VIEW_NAMES.has(f.name.trim());

/** 입력칸 (props 로 받는 값은 뺀다) */
export const fieldInfos = (input: FormInput): FieldInfo[] => infosOf(input.fields.filter((f) => !isPropField(input, f)));

/** 화면 props 로 받는 값 (경로 ID) */
export const propInfos = (input: FormInput): FieldInfo[] => infosOf(input.fields.filter((f) => isPropField(input, f)));

/** 미리 보기로 넘길 props 값 — 저장한 요청 값 → 기본값 → 선택지 · 1 · 'test' */
export function propSamples(input: FormInput, saved: Record<string, string> = {}): Record<string, unknown> {
  return Object.fromEntries(
    propInfos(input).map((i) => {
      const raw = saved[i.key]?.trim() || i.f.defaultValue.trim() || String(i.opts[0] ?? (i.isNum ? 1 : 'test'));
      return [i.key, i.isNum ? Number(raw) : i.f.type === 'boolean' ? raw === 'true' : raw];
    }),
  );
}

function infosOf(fields: FormField[]): FieldInfo[] {
  const list = fields
    .filter((f) => f.name.trim())
    .map((field) => {
      // 선택지가 없으면 선택형 입력칸을 쓸 수 없다 — 글자 입력(배열은 쉼표 목록)으로
      const noOpts = !field.options.split(',').some((s) => s.trim());
      const isFile = isFileType(field.type);
      const f: FormField = isFile || field.control === 'file' ? { ...field, control: isFile ? 'file' : field.type.endsWith('[]') ? 'list' : field.type === 'boolean' ? 'checkbox' : 'text' } : noOpts && ['select', 'radio', 'checks'].includes(field.control) ? { ...field, control: field.type.endsWith('[]') ? 'list' : field.type === 'number' ? 'number' : 'text' } : field;
      const path = f.name.trim().split('.').slice(0, 2);
      const isNum = f.type === 'number' || f.type === 'number[]';
      const isArr = f.type.endsWith('[]');
      const rawOpts = f.options
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const opts = isNum ? rawOpts.map(Number).filter((n) => Number.isFinite(n)) : rawOpts;
      const usesOpts = opts.length > 0 && (f.control === 'select' || f.control === 'radio' || f.control === 'checks');
      const base = f.type === 'boolean' ? 'boolean' : usesOpts ? unionOf(opts) : isNum ? 'number' : 'string';
      const dataTs = isFile ? f.type : isArr ? (usesOpts && opts.length > 1 ? `(${base})[]` : `${base}[]`) : base;
      const valueTs = isFile ? (isArr ? 'File[]' : 'File | null') : f.type === 'boolean' ? 'boolean' : f.control === 'checks' ? 'string[]' : 'string';
      const defaults = f.defaultValue
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const defaultLit = isFile ? (isArr ? '[]' : 'null') : f.type === 'boolean' ? String(f.defaultValue.trim() === 'true') : f.control === 'checks' ? `[${defaults.map((d) => lit(d)).join(', ')}]` : lit(f.defaultValue);
      const label = f.label.trim() || f.name.trim();
      return {
        f,
        path,
        key: path.join('.'),
        local: camelCase(path.join(' ')) || 'value',
        label,
        opts: usesOpts ? opts : [],
        isNum,
        isArr,
        isFile,
        optional: !f.required && f.type !== 'boolean',
        valueTs,
        dataTs,
        defaultLit,
        msg: messages(f, label),
      } as FieldInfo;
    });
  const terms = (i: FieldInfo, seen: string[] = []): NonNullable<FieldInfo['when']>['terms'] => {
    const w = i.f.when;
    const info = w && list.find((x) => x.key === w.field && x !== i);
    const values = w ? matchValues(w) : [];
    if (!info || !values.length || seen.includes(i.key)) return [];
    return [...(info.f.when?.act === 'show' ? terms(info, [...seen, i.key]) : []), { info, values }];
  };
  return list.map((i) => {
    const t = i.f.in === 'path' ? [] : terms(i);
    // 조건이 걸린 칸은 비어 있을 수 있다 (체크박스는 false)
    return t.length ? Object.assign(i, { when: { act: i.f.when!.act, terms: t }, optional: i.f.type !== 'boolean' }) : i;
  });
}

/** 객체 접근식 (d.address.city, d['a-b']) */
export const at = (obj: string, path: string[]) => path.reduce((o, k) => access(o, k), obj);
export { isIdent, propKey };

/** 필드 목록을 중첩 객체 모양으로 (address.city → address: { city }) — 순서 유지 */
export type Node = { key: string; info?: FieldInfo; children?: Node[] };
export function tree(infos: FieldInfo[]): Node[] {
  const out: Node[] = [];
  for (const i of infos) {
    if (i.path.length === 1) out.push({ key: i.path[0], info: i });
    else {
      let parent = out.find((n) => n.key === i.path[0] && n.children);
      if (!parent) out.push((parent = { key: i.path[0], children: [] }));
      parent.children!.push({ key: i.path[1], info: i });
    }
  }
  return out;
}

/** 중첩 객체 타입 · 리터럴 출력 — leaf(info) → 한 줄 */
export function printObject(nodes: Node[], leaf: (i: FieldInfo) => string, indent = '  ', sep = ','): string[] {
  const lines: string[] = [];
  for (const n of nodes) {
    if (n.info) lines.push(`${indent}${leaf(n.info)}${sep}`);
    else {
      lines.push(`${indent}${propKey(n.key)}: {`);
      lines.push(...printObject(n.children!, leaf, `${indent}  `, sep));
      lines.push(`${indent}}${sep}`);
    }
  }
  return lines;
}
