/**
 * 입력칸 조건 — 다른 칸의 값에 따라 칸을 보이거나 꼭 넣게 한다.
 * 숨은 칸은 검사하지 않고 보내지 않는다 (쓰던 값은 화면에 남아 조건을 되돌리면 다시 나온다).
 */
import type { FormField, FormInput } from '../../model/form.types';
import { type MatchField, matchValues } from '../conditions';
import { type FieldInfo, fieldInfos, isPropField, litOf } from './fields';
import { formFromApi } from './fromApi';

/** 조건의 기준이 될 수 있는 칸 — 값 하나를 견줄 수 있는 것만 (파일 · 비밀번호 · 긴 글 · 쉼표 목록은 뺀다) */
const canDrive = (i: FieldInfo) => !i.isFile && !['password', 'textarea', 'list'].includes(i.f.control);

/** f 의 조건으로 고를 수 있는 칸 — 선택지를 아는 칸 먼저 */
export function whenFields(input: FormInput, f: FormField): MatchField[] {
  const list = fieldInfos(input)
    .filter((i) => i.f.id !== f.id && canDrive(i))
    .map((i) => ({
      key: i.key,
      label: i.label,
      options: i.f.type === 'boolean' ? [{ value: 'true', label: '켬' }, { value: 'false', label: '끔' }] : i.opts.map((o) => ({ value: String(o), label: String(o) })),
    }));
  return [...list.filter((x) => x.options.length), ...list.filter((x) => !x.options.length)];
}

/** 조건을 달 수 있는 칸 — 주소에 들어가는 값은 늘 있어야 한다 */
export const canHaveWhen = (input: FormInput, f: FormField) => !isPropField(input, f) && f.in !== 'path';

/** 조건 검증 — 오류 문구 */
export function whenErrors(input: FormInput): string[] {
  const errs: string[] = [];
  const all = input.fields.filter((f) => f.name.trim());
  const targets = all.filter((f) => f.when && canHaveWhen(input, f));
  if (!targets.length || !input.api) return errs;
  const byKey = new Map(all.map((f) => [f.name.trim(), f]));
  const needed = new Set(formFromApi(input.api).fields.filter((f) => f.required).map((f) => `${f.in}:${f.name.trim()}`));
  for (const f of targets) {
    const w = f.when!;
    const name = f.label.trim() || f.name.trim();
    const driver = whenFields(input, f).find((x) => x.key === w.field);
    const values = matchValues(w);
    if (!driver) {
      errs.push(`③ "${name}" 조건의 기준 칸 "${w.field}" 을(를) 쓸 수 없습니다 — 다시 고르거나 조건을 끄세요.`);
      continue;
    }
    if (!values.length) errs.push(`③ "${name}" 조건의 값을 하나 이상 고르세요 (${driver.label}).`);
    const known = driver.options.map((o) => o.value);
    const lost = known.length ? values.filter((v) => !known.includes(v)) : [];
    if (lost.length) errs.push(`③ "${name}" 조건의 값 ${lost.join(', ')} 이(가) ${driver.label} 의 선택지에 없습니다.`);
    if (!known.length && byKey.get(w.field)?.type === 'number' && values.some((v) => Number.isNaN(Number(v)))) errs.push(`③ "${name}" 조건 — ${driver.label} 은(는) 숫자입니다. 값을 숫자로 적어 주세요.`);
    if (f.type === 'boolean') {
      if (w.act === 'require') errs.push(`③ "${name}" — 체크박스는 늘 true / false 를 보내므로 "필수" 조건을 쓸 수 없습니다. "보이기" 를 고르세요.`);
    } else if (needed.has(`${f.in}:${f.name.trim()}`)) errs.push(`③ "${name}" 은(는) API 에서 꼭 보내야 하는 값이라 조건을 달 수 없습니다 — 비운 채로 보내도 되는 값이면 1단계에서 선택 값으로 바꾸세요.`);
    // 서로 물고 도는 "보이기" — 한 번 숨으면 다시 보일 수 없다
    const seen = new Set<string>([f.name.trim()]);
    for (let at = w.act === 'show' ? byKey.get(w.field) : undefined; at?.when?.act === 'show'; at = byKey.get(at.when.field)) {
      seen.add(at.name.trim());
      if (seen.has(at.when.field)) {
        errs.push(`③ "${name}" 의 보이기 조건이 서로 물고 돕니다 (${[...seen].join(' → ')}).`);
        break;
      }
    }
  }
  return [...new Set(errs)];
}

/* ───────────────────────── 생성 코드 ───────────────────────── */

const seg = (key: string) => (/^[A-Za-z_$][\w$]*$/.test(key) ? `.${key}` : `['${key}']`);
/** 조건 함수 부르기 — createOrderFormWhen.coupon(values) */
export const whenCall = (table: string, i: FieldInfo, values: string) => `${table}${seg(i.key)}(${values})`;
/** 보일 때만 있는 칸 */
export const isHideable = (i: FieldInfo) => i.when?.act === 'show';
/** 조건이 맞으면 꼭 넣어야 하는 칸 */
export const needsWhen = (i: FieldInfo) => !!i.when && i.f.type !== 'boolean' && (i.when.act === 'require' || i.f.required);

const at = (path: string[]) => `v.${path.join('.')}`;
function termExpr({ info: i, values }: NonNullable<FieldInfo['when']>['terms'][number]): string {
  const x = at(i.path);
  if (i.f.type === 'boolean') return values.length > 1 ? `[true, false].includes(${x})` : values[0] === 'true' ? x : `!${x}`;
  const list = `[${values.map((v) => litOf(v)).join(', ')}]`;
  if (i.valueTs === 'string[]') return values.length > 1 ? `${x}.some((x) => ${list}.includes(x))` : `${x}.includes(${litOf(values[0])})`;
  // 직접 적는 숫자 — 1 과 1.0 을 같게, 빈 칸을 0 으로 보지 않게
  if (i.isNum && !i.opts.length) return values.length > 1 ? `${x}.trim() !== '' && [${values.map(Number).join(', ')}].includes(Number(${x}))` : `${x}.trim() !== '' && Number(${x}) === ${Number(values[0])}`;
  const text = i.opts.length || i.f.control === 'date' ? x : `${x}.trim()`;
  return values.length > 1 ? `${list}.includes(${text})` : `${text} === ${litOf(values[0])}`;
}

/** 조건 함수가 받는 값의 타입 — 기준 칸만 */
function paramType(infos: FieldInfo[]): string {
  const tops = new Map<string, string[]>();
  const flat: string[] = [];
  for (const i of new Map(infos.map((x) => [x.key, x])).values()) {
    if (i.path.length === 1) flat.push(`${i.path[0]}: ${i.valueTs}`);
    else tops.set(i.path[0], [...(tops.get(i.path[0]) ?? []), `${i.path[1]}: ${i.valueTs}`]);
  }
  return `{ ${[...flat, ...[...tops].map(([k, xs]) => `${k}: { ${xs.join('; ')} }`)].join('; ')} }`;
}

/** 조건 함수 모음 — 화면(보이기 · 별표)과 검증이 같이 쓴다 */
export function whenDecl(table: string, fields: FieldInfo[]): string[] {
  const list = fields.filter((i) => i.when);
  if (!list.length) return [];
  return [
    '/** 입력칸 조건 — 지금 값에서 보이는 칸인지 · 꼭 넣어야 하는 칸인지 */',
    `export const ${table} = {`,
    ...list.flatMap((i) => {
      const { act, terms } = i.when!;
      const why = terms.map((t) => `${t.info.label} ${t.info.f.type === 'boolean' ? (t.values.length > 1 ? '' : t.values[0] === 'true' ? '켬' : '끔') : t.values.join(' · ')}`.trim()).join(', ');
      const name = /^[A-Za-z_$][\w$]*$/.test(i.key) ? i.key : `'${i.key}'`;
      return [`  /** ${i.label} — ${act === 'show' ? '보이는' : '필수인'} 때: ${why} */`.replace(/\*\/(?=.*\*\/)/g, '* /'), `  ${name}: (v: ${paramType(terms.map((t) => t.info))}) => ${terms.map(termExpr).join(' && ')},`];
    }),
    '};',
  ];
}

/** 이 칸이 바뀌면 조건이 달라지는 칸들 (기준 칸 → 조건이 걸린 칸) */
export function linkedFields(fields: FieldInfo[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const i of fields) for (const t of i.when?.terms ?? []) out.set(t.info.key, [...(out.get(t.info.key) ?? []), i.key]);
  return out;
}
