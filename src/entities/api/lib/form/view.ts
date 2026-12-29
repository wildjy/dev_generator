/**
 * 폼 화면 — 폼 훅 · 화면 상태 훅을 쓰는 컴포넌트.
 * 2단계 상태 · 폼은 최소 마크업(Tailwind) 화면 예시를, 3단계 UI 컴포넌트는 같은 구조를 sharedUI 부품으로 만든다 (kit).
 */
import type { FormInput } from '../../model/form.types';
import type { FormChecks } from '../../model/screen.types';
import { josa } from '@/shared/lib/josa';
import { at, fieldInfos, type FieldInfo, isIdent } from './fields';
import { acceptTokens } from '../params';
import { screenKey } from '../queryKey';
import { inlineQueryOptions } from '../queryOptions';
import { ind, jsxText, responseView } from '../respView';
import { FILE_VIEW, fileViewDecl, type UsageFlavor } from '../viewKit';
import { type Ctx, gateProps, passesResult } from './ctx';
import { isHideable, linkedFields, whenCall } from './when';
import { CONTROL_HEIGHT, CONTROL_MIN_HEIGHT } from '@/shared/ui/sharedUI/common/controlSize';

const q = (s: string) => `'${s.replace(/'/g, "\\'")}'`;
/** JSX 속성 값 */
const attr = (s: string) => JSON.stringify(s);
/** 로그인 — 화면 자체가 폼이라 열기 버튼 · 저장 횟수 없이 그리고, 성공한 뒤 할 일(화면 이동)을 props 로 받는다 */
export const isLoginApi = (api: { fnName: string; purpose: string } | null | undefined) => api?.purpose === 'mutation' && /^(login|signin)/i.test(api.fnName);
const isLogin = (c: Ctx) => isLoginApi(c.input.api);
/** 열고 닫을 것이 없는 화면 (로그인 · 입력칸 없는 삭제 버튼) — 화면 상태를 만들지 않고 성공 뒤 할 일을 props 로 받는다 */
export const isDirectForm = (input: FormInput | null | undefined) => !!input && input.kind === 'form' && (isLoginApi(input.api) || !fieldInfos(input).length);
/** 되돌리기 어려운 버튼 — 확인 창을 거친다 */
const needsConfirm = (c: Ctx) => c.bare && (c.spec.method === 'DELETE' || /^(delete|remove|cancel|withdraw|revoke|terminate)/i.test(c.spec.fnName));
/** 설명의 첫 부분 (주문 취소 — 배송 전만 가능 → 주문 취소) */
const shortDesc = (c: Ctx) => c.input.description.split(/ — |\n|\(/)[0].trim();
/** 제출 버튼 글자 — 입력칸 없는 버튼은 "등록" 이 맞지 않으므로 설명으로 (주문 취소) */
export function submitLabel(c: Ctx): string {
  if (isLogin(c)) return '로그인';
  const d = shortDesc(c);
  if (c.bare && c.spec.method !== 'DELETE') return d && d.length <= 12 && !/['"\\{}<>]/.test(d) ? d : '실행';
  return SUBMIT[c.spec.method] ?? '저장';
}
const SUBMIT: Record<string, string> = { POST: '등록', PUT: '저장', PATCH: '저장', DELETE: '삭제' };
/** 입력칸 · 선택 상자 · 버튼 높이를 h-9 로 맞춰 한 줄에 놓일 때 어긋나지 않게 한다 (여러 줄 입력은 py-2) */
const INPUT = 'h-9 rounded border border-gray-300 px-3';
const TEXTAREA = 'rounded border border-gray-300 px-3 py-2';
/** 칸 제목 글자 (legend 는 flex gap 이 안 붙으므로 mb-1 을 더해 span + gap-1 과 같은 높이로) */
const TITLE = 'text-sm font-semibold';

/** 화면 부품 — Tailwind(2단계 화면 예시) / sharedUI(3단계 입력 · 검색 화면). used = 쓴 sharedUI 부품 (import 를 만든다) */
export interface Ui {
  kit: UsageFlavor;
  used: Set<string>;
}

/** 버튼 — primary = 제출 (sharedUI Button 은 type="submit" 만 제출 버튼으로 그린다) */
export function button(ui: Ui, label: string, o: { submit?: boolean; onClick?: string; disabled?: string; primary?: boolean; /** 글자가 긴 버튼 — sharedUI 의 고정 너비를 넓힌다 */ wide?: boolean }): string[] {
  if (ui.kit === 'sharedui') {
    ui.used.add('Button');
    const props = [o.submit ? 'type="submit"' : '', 'size="sm"', `mode="${o.primary ? 'primary' : 'tertiary'}"`, o.wide ? 'addClass="w-auto px-4"' : '', o.onClick ? `onClick={${o.onClick}}` : '', o.disabled ? `disabled={${o.disabled}}` : '']
      .filter(Boolean)
      .join(' ');
    return [`<Button ${props}>`, `  ${label}`, `</Button>`];
  }
  const cls = o.primary ? `h-9 rounded bg-blue-700 px-4 text-white${o.disabled ? ' disabled:opacity-50' : ''}` : `h-9 rounded border px-4${o.disabled ? ' disabled:opacity-50' : ''}`;
  const props = [`type="${o.submit ? 'submit' : 'button'}"`, o.onClick ? `onClick={${o.onClick}}` : '', o.disabled ? `disabled={${o.disabled}}` : '', `className="${cls}"`].filter(Boolean).join(' ');
  // 짧은 글자는 한 줄로 (2단계 화면 예시와 같은 모양)
  return label.startsWith('{') ? [`<button ${props}>`, `  ${label}`, `</button>`] : [`<button ${props}>${label}</button>`];
}

/**
 * 입력칸 하나 (JSX 줄)
 * 모든 칸 = [제목 줄 · 입력 줄(h-9) · 에러 줄] — 검색 폼처럼 칸이 가로로 놓여도 입력 줄 높이가 같고,
 * 에러 줄은 아래로만 늘어나 다른 칸을 밀지 않는다 (폼은 items-start).
 */
function fieldJsx(c: Ctx, i: FieldInfo, ui: Ui): string[] {
  const jsx = inputJsx(c, i, ui);
  return isHideable(i) ? [`{${whenCall(c.n.when, i, 'values')} && (`, ...ind(jsx, 2), ')}'] : jsx;
}

function inputJsx(c: Ctx, i: FieldInfo, ui: Ui): string[] {
  const inRow = c.kind === 'search';
  const rhf = c.flavor === 'rhf';
  const key = i.key;
  const v = at('values', i.path);
  const seg = (p: string) => (isIdent(p) ? p : `[${q(p)}]`);
  const err = rhf ? `errors.${i.path.map(seg).join('?.')}?.message`.replace('.[', '[').replace(/\?\.\[/g, '?.[') : `errors[${q(key)}]`;
  // 기준 칸이 바뀌면 조건이 걸린 칸의 오류를 지운다 (직접 useState 는 setField 가 한다)
  const linked = linkedFields(c.fields).get(key);
  const reg = linked ? `{...register(${q(key)}, { onChange: () => form.clearErrors([${linked.map(q).join(', ')}]) })}` : `{...register(${q(key)})}`;
  const set = (val: string) => `onChange={(e) => setField(${q(key)}, ${val})}`;
  const star = i.when?.act === 'require' ? `${whenCall(c.n.when, i, 'values')} ? ' *' : ''` : '';
  const fixedLabel = `${i.label}${!star && i.f.required && i.f.type !== 'boolean' ? ' *' : ''}`;
  /** 제목 글자 · sharedUI Field 의 label 속성 값 */
  const text = jsxText(i.label);
  const label = star ? `${text}{${star}}` : jsxText(fixedLabel);
  const labelAttr = star ? `{\`${i.label.replace(/[\\`$]/g, '\\$&')}\${${star}}\`}` : attr(fixedLabel);
  const tip = i.f.hint?.trim();
  // 안내 글은 칸의 너비를 넓히지 않는다 (w-0 + min-w-full)
  const notes = [...(tip ? [`  <span className="w-0 min-w-full break-keep text-xs text-gray-500">${jsxText(tip)}</span>`] : []), `  {${err} && <span role="alert" className="text-xs text-red-600">{${err}}</span>}`];
  const opts = i.opts.map(String);
  const control = (i.f.control === 'select' || i.f.control === 'radio' || i.f.control === 'checks') && !opts.length ? (i.isArr ? 'list' : 'text') : i.f.control;
  // 비밀번호 관리자가 저장된 값을 채울지(로그인 · 현재 비밀번호) 새로 만들지(가입 · 변경) 구분
  const secret = ` autoComplete="${isLogin(c) || /current|old/i.test(key) ? 'current' : 'new'}-password"`;
  if (i.isFile) {
    // 고른 파일 이름을 직접 보여 주므로 두 폼 방식 모두 값(File)으로 다룬다
    const now = rhf ? `form.watch(${q(key)})` : v;
    const put = (val: string) => (rhf ? `form.setValue(${q(key)}, ${val}, { shouldDirty: true, shouldValidate: isSubmitted })` : `setField(${q(key)}, ${val})`);
    const accept = acceptTokens(i.f.rules.accept).join(',');
    const input = [
      `  <FileInput`,
      `    label=${attr(i.label)}`,
      ...(accept ? [`    accept=${attr(accept)}`] : []),
      ...(i.isArr ? ['    multiple'] : []),
      `    value={${now}}`,
      `    onChange={(files) => ${put(i.isArr ? 'files' : 'files[0] ?? null')}}`,
      `  />`,
    ];
    if (ui.kit === 'sharedui') return (ui.used.add('Field'), [`<Field label=${labelAttr}>`, ...input, ...notes, `</Field>`]);
    return [`<div className="flex flex-col gap-1">`, `  <span className="${TITLE}">${label}</span>`, ...input, ...notes, `</div>`];
  }
  if (ui.kit === 'sharedui') return sharedField(ui, { control, secret, label: labelAttr, title: i.label, inRow, rhf, key, v, reg, set, notes, opts });
  // 가로 배치(검색)는 다른 칸처럼 제목 줄 + 입력 줄, 세로 배치(입력 폼)는 체크박스 옆에 글자
  if (control === 'checkbox' && inRow)
    return [
      `<label className="flex flex-col gap-1">`,
      `  <span className="${TITLE}">${text}</span>`,
      `  <span className="flex h-9 items-center">`,
      `    <input type="checkbox" ${rhf ? reg : `checked={${v}} ${set('e.target.checked')}`} />`,
      `  </span>`,
      ...notes,
      `</label>`,
    ];
  if (control === 'checkbox')
    return [`<label className="flex items-center gap-2">`, `  <input type="checkbox" ${rhf ? reg : `checked={${v}} ${set('e.target.checked')}`} />`, `  <span>${text}</span>`, `</label>`];
  if (control === 'radio' || control === 'checks') {
    const each = opts.map((o) =>
      control === 'radio'
        ? `    <input type="radio" value=${attr(o)} ${rhf ? reg : `checked={${v} === ${q(o)}} onChange={() => setField(${q(key)}, ${q(o)})}`} />`
        : `    <input type="checkbox" value=${attr(o)} ${rhf ? reg : `checked={${v}.includes(${q(o)})} ${set(`e.target.checked ? [...${v}, ${q(o)}] : ${v}.filter((x) => x !== ${q(o)})`)}`} />`,
    );
    return [
      `<fieldset className="flex flex-col gap-1">`,
      `  <legend className="mb-1 ${TITLE}">${label}</legend>`,
      `  <div className="flex min-h-9 flex-wrap items-center gap-x-3">`,
      ...opts.flatMap((o, k) => [`  <label className="flex items-center gap-1">`, each[k], `    ${o}`, `  </label>`]).map((l) => `  ${l}`),
      `  </div>`,
      ...notes,
      `</fieldset>`,
    ];
  }
  let input: string[];
  if (control === 'select')
    input = [
      `  <select ${rhf ? reg : `value={${v}} ${set('e.target.value')}`} className="${INPUT}">`,
      `    <option value="">선택</option>`,
      ...opts.map((o) => `    <option value=${attr(o)}>${o}</option>`),
      `  </select>`,
    ];
  else if (control === 'textarea') input = [`  <textarea rows={3} ${rhf ? reg : `value={${v}} ${set('e.target.value')}`} className="${TEXTAREA}" />`];
  else {
    const type = control === 'date' ? 'date' : control === 'number' ? 'number' : control === 'password' ? 'password' : 'text';
    const ph = control === 'list' ? ` placeholder="쉼표로 구분"` : control === 'password' ? secret : '';
    input = [`  <input type="${type}"${ph} ${rhf ? reg : `value={${v}} ${set('e.target.value')}`} className="${INPUT}" />`];
  }
  return [`<label className="flex flex-col gap-1">`, `  <span className="${TITLE}">${label}</span>`, ...input, ...notes, `</label>`];
}

/** 파일 고르기 부품 — 버튼으로 열고, 고른 파일의 이름 · 크기를 보이고 하나씩 뺀다 (여러 개면 더해 간다) */
function fileInputDecl(ui: Ui): string[] {
  const size = ui.kit === 'sharedui' ? CONTROL_MIN_HEIGHT.sm : 'min-h-9';
  return [
    `/** 파일 고르기 — 버튼으로 열고, 고른 파일은 이름 · 크기로 보인다. 여러 개면 고를 때마다 더한다 */`,
    `function FileInput({ label, value, onChange, accept, multiple }: { label: string; value: File | File[] | null; onChange: (files: File[]) => void; accept?: string; multiple?: boolean }) {`,
    `  const input = useRef<HTMLInputElement>(null);`,
    `  const files = value ? [value].flat() : [];`,
    `  const pick = (e: ChangeEvent<HTMLInputElement>) => {`,
    `    const picked = [...(e.target.files ?? [])];`,
    `    e.target.value = ''; // 같은 파일도 다시 고를 수 있게`,
    `    if (picked.length) onChange(multiple ? [...files, ...picked] : picked);`,
    `  };`,
    `  const size = (n: number) => (n < 1024 * 1024 ? \`\${Math.ceil(n / 1024)}KB\` : \`\${(n / 1024 / 1024).toFixed(1)}MB\`);`,
    `  return (`,
    `    <div role="group" aria-label={label} className="flex ${size} flex-wrap items-center gap-2">`,
    `      <input ref={input} type="file" hidden accept={accept} multiple={multiple} onChange={pick} />`,
    ...ind(button(ui, '파일 선택', { onClick: '() => input.current?.click()' }), 6),
    `      {files.length === 0 && <span className="text-sm text-gray-500">고른 파일이 없습니다.</span>}`,
    `      {files.length > 0 && (`,
    `        <ul className="flex w-full min-w-0 flex-col gap-1 text-sm md:w-auto md:flex-1">`,
    `          {files.map((file, i) => (`,
    `            <li key={i} className="flex min-w-0 items-center gap-2">`,
    `              <span className="min-w-0 truncate">{file.name}</span>`,
    `              <span className="shrink-0 text-gray-500">{size(file.size)}</span>`,
    `              <button type="button" onClick={() => onChange(files.filter((_, k) => k !== i))} aria-label={\`\${file.name} 빼기\`} className="shrink-0 text-gray-500 underline">`,
    `                빼기`,
    `              </button>`,
    `            </li>`,
    `          ))}`,
    `        </ul>`,
    `      )}`,
    `    </div>`,
    `  );`,
    `}`,
  ];
}

/**
 * sharedUI 입력칸 — Field(제목 + 칸) 안에 TextInput · TextArea · Select · Radio · CheckBox.
 * 크기: 한 줄 부품(Button · TextInput · Select)은 모두 size="sm", 체크박스 · 라디오 줄도 같은 높이(CONTROL_HEIGHT.sm) — 검색 줄에서 버튼과 높이가 맞는다.
 * react-hook-form 은 register 를 그대로 펼친다 (React 19 — 부품이 ref 를 input 에 넘김).
 */
function sharedField(
  ui: Ui,
  o: { control: string; secret: string; label: string; title: string; inRow: boolean; rhf: boolean; key: string; v: string; reg: string; set: (val: string) => string; notes: string[]; opts: string[] },
): string[] {
  const { control, rhf, key, v, reg, set, notes, opts } = o;
  const use = (...names: string[]) => names.forEach((n) => ui.used.add(n));
  const field = (body: string[], label = o.label) => (use('Field'), [`<Field label=${label}${o.inRow ? ' addClass="min-w-40"' : ''}>`, ...body, ...notes, `</Field>`]);
  if (control === 'checkbox') {
    use('CheckBox');
    const box = `<CheckBox label=${attr(o.title)} ${rhf ? reg : `checked={${v}} ${set('e.target.checked')}`} />`;
    return o.inRow ? field([`  <span className="flex ${CONTROL_HEIGHT.sm} items-center">`, `    ${box}`, `  </span>`], attr(o.title)) : [box];
  }
  if (control === 'radio' || control === 'checks') {
    use(control === 'radio' ? 'Radio' : 'CheckBox');
    const each = opts.map((x) =>
      control === 'radio'
        ? `    <Radio size="sm" value=${attr(x)} label=${attr(x)} ${rhf ? reg : `name=${attr(key)} checked={${v} === ${q(x)}} onChange={() => setField(${q(key)}, ${q(x)})}`} />`
        : `    <CheckBox value=${attr(x)} label=${attr(x)} ${rhf ? reg : `checked={${v}.includes(${q(x)})} ${set(`e.target.checked ? [...${v}, ${q(x)}] : ${v}.filter((x) => x !== ${q(x)})`)}`} />`,
    );
    return field([`  <div role="group" aria-label=${attr(o.title)} className="flex ${CONTROL_MIN_HEIGHT.sm} flex-wrap items-center gap-x-4 gap-y-1">`, ...each, `  </div>`]);
  }
  if (control === 'select') {
    use('Select');
    const options = `[${opts.map((x) => `{ value: ${q(x)}, label: ${q(x)} }`).join(', ')}]`;
    return field([`  <Select size="sm" label="선택" options={${options}} ${rhf ? reg : `value={${v}} ${set('e.target.value')}`} />`]);
  }
  if (control === 'textarea') {
    use('TextArea');
    return field([`  <TextArea rows={3} aria-label=${attr(o.title)} ${rhf ? reg : `value={${v}} ${set('e.target.value')}`} />`]);
  }
  use('TextInput');
  const type = control === 'date' ? 'date' : control === 'number' ? 'number' : control === 'password' ? 'password' : 'text';
  const ph = control === 'list' ? ` placeholder="쉼표로 구분"` : control === 'password' ? o.secret : '';
  return field([`  <TextInput size="sm" type="${type}"${ph} aria-label=${attr(o.title)} ${rhf ? reg : `value={${v}} ${set('e.target.value')}`} />`]);
}

export interface ViewParts {
  /** 컴포넌트 코드 (import 제외) */
  body: string[];
  /** 필요한 import (react 이름 · 그 밖의 줄) */
  react: string[];
  /** 쓴 sharedUI 부품 (kit = sharedui) */
  shared: Set<string>;
  /** 폼 모델에서 더 가져올 이름 (입력칸 조건) */
  model: string[];
  /** 폼 훅 파일에서 더 가져올 타입 (onSuccess 가 받는 응답) */
  hookTypes: string[];
  /** 폼 모델에서 더 가져올 타입 (단계의 입력칸 이름) */
  modelTypes?: string[];
}

export interface ViewOptions {
  /** 입력 폼을 처음부터 연다 — 화면 상태(열림 · 저장 횟수) 없이 onSuccess props 를 받는다 */
  open?: boolean;
  /** 지금 값을 조회해 채우고 연다 (수정 화면) — 조회 줄 · 불러오는 중 / 오류 줄 · 입력칸 값 줄. 화면 상태(열기 · 저장 횟수) 없이 바로 폼 */
  source?: { query: string; guards: (idKey: string) => string[]; initial: string[] };
  /** 입력칸을 단계로 나눈다 (2단계 이상일 때) — 다음을 누를 때 그 단계만 검사하고 마지막에 한 번 보낸다 */
  steps?: { title: string; keys: string[] }[];
  /** 보내기 전에 끝내야 하는 확인 (단계 · 지금 값 채우기와는 함께 쓰지 않는다) */
  checks?: FormChecks;
  /** 화면 부품 (기본 tailwind = 2단계 화면 예시) */
  kit?: UsageFlavor;
  /** 컴포넌트 이름 (기본 {이름}View) */
  name?: string;
  /** 그리지 않을 입력칸 key — 화면이 정하는 값(페이지 · 크기). 값은 폼 기본값 그대로 요청에 들어간다 */
  skip?: string[];
  /** 검색 결과 — 적용된 조건 식 → JSX 한 줄. 주면 기본 결과 컴포넌트(…Result)를 만들지 않는다 */
  result?: (applied: string) => string;
  /** 조건을 넣기 전 안내 */
  idle?: string;
  /** 조건을 넣기 전에도 결과를 그린다 — result 가 비어 있는 조건(null)도 받을 때 */
  always?: boolean;
  /** 화면이 더 받는 선택 props (행 누르기 등) — 결과에 넘기는 것은 result 가 한다 */
  props?: { name: string; type: string; doc: string; required?: boolean }[];
}

/** 검색 결과 — 1단계 조회 훅 (L1 은 useQuery + API 함수) */
function resultLines(c: Ctx): string[] {
  const n = c.n;
  const g = c.gate;
  const call =
    c.level === 1
      ? [
          `  const args = ${n.toArgs}(data);`,
          g
            ? `  const query = useQuery({ queryKey: ${screenKey(c.spec, ['...args'])}, queryFn: () => ${c.spec.fnName}(...args), enabled: !!${g}${inlineQueryOptions(c.spec)} });`
            : `  const query = useQuery({ queryKey: ${screenKey(c.spec, ['...args'])}, queryFn: () => ${c.spec.fnName}(...args)${inlineQueryOptions(c.spec)} });`,
        ]
      : c.level >= 4
        ? [`  const query = ${c.spec.hookName}(${n.toArgs}(data)${g ? `, ${g}` : ''});`]
        : [`  const query = ${c.spec.hookName}(...${n.toArgs}(data${g ? `, ${g}` : ''}));`];
  return [
    `/** 검색 결과 — 조건이 정해진 뒤에만 그린다 (조건 없이 조회 훅이 돌지 않게)${g ? ` · ${g} 값이 비면 요청하지 않는다` : ''} */`,
    `function ${n.result}({ data${g ? `, ${g}` : ''} }: { data: ${n.data}${g ? `; ${g}: ${c.spec.enabledByType}` : ''} }) {`,
    ...call,
    `  if (query.isPending) return <p className="text-sm text-gray-500">불러오는 중…</p>;`,
    `  if (query.isError) return <p role="alert" className="text-sm text-red-600">{query.error.message}</p>;`,
    // 응답 값을 빠짐없이 — 목록이면 함께 온 값 + 항목마다 카드, 객체면 항목 : 값 (공통 responseView, API 테스트 실사용 화면과 같은 모양)
    ...(c.spec.respKind === 'json'
      ? ['  return (', ...ind(responseView(c.spec.respModel?.root, 'query.data'), 4), '  );']
      : c.spec.respKind === 'blob'
        ? [`  return <${FILE_VIEW} file={query.data} />;`]
        : ['  return <pre className="overflow-auto rounded bg-gray-50 p-3 text-xs">{JSON.stringify(query.data, null, 2)}</pre>;']),
    `}`,
    // 파일 · 이미지 응답 — 이미지면 <img> (공통 FileView, API 테스트 실사용 화면 · 3단계와 같은 부품)
    ...(c.spec.respKind === 'blob' ? ['', ...fileViewDecl()] : []),
  ];
}

/** 화면 props 에 선택 속성을 더한다 (enabled 조건 props 가 있으면 같은 타입에) */
function withProps(c: Ctx, gp: ReturnType<typeof gateProps>, extra: NonNullable<ViewOptions['props']>): ReturnType<typeof gateProps> {
  if (!extra.length) return gp;
  const type = `${c.n.view}Props`;
  const names = [...(c.gate ? [c.gate] : []), ...extra.map((p) => p.name)];
  const lines = extra.flatMap((p) => [`  /** ${p.doc} */`, `  ${p.name}${p.required ? '' : '?'}: ${p.type};`]);
  const at = gp.decl.lastIndexOf('}');
  return {
    decl: at < 0 ? [`export interface ${type} {`, ...lines, '}', ''] : [...gp.decl.slice(0, at), ...lines, ...gp.decl.slice(at)],
    sig: `{ ${names.join(', ')} }: ${type}`,
    pass: names.map((n) => ` ${n}={${n}}`).join(''),
  };
}

/**
 * 확인 창 (공통) — 화면의 close(닫기) · isPending(보내는 중)을 쓴다. text = 묻는 글(JSX), error = 창 안에 보일 오류 줄, run = 확인을 눌렀을 때.
 * 입력 화면의 삭제 버튼과 목록의 일괄 처리가 같이 쓴다
 */
export function confirmPopup(ui: Ui, o: { title: string; text: string; error?: string; label: string; run: string }): string[] {
  const body = [
    `<h2 className="text-lg font-semibold">${jsxText(o.title)}</h2>`,
    `<p className="mt-2 break-all text-sm text-gray-700">${o.text}</p>`,
    ...(o.error ? [o.error] : []),
    `<div className="mt-5 flex justify-end gap-2">`,
    // 첫 버튼(취소)에 초점이 간다 — Enter 를 잘못 눌러도 지워지지 않게
    ...ind([...button(ui, '취소', { onClick: 'close' }), ...button(ui, `{isPending ? '처리 중…' : '${o.label}'}`, { onClick: o.run, primary: true, disabled: 'isPending' })], 2),
    `</div>`,
  ];
  return ui.kit === 'sharedui'
  ? (ui.used.add('LayerPopup'), [`<LayerPopup isOpen OpenEvent={close} close={false} role="alertdialog" aria-modal="true" aria-label=${attr(o.title)} addClass="w-[90vw] md:w-[400px] md:px-6 md:py-6 md:pt-6">`, ...ind(body, 2), `</LayerPopup>`])
  : [
      `<dialog`,
      `  ref={(el) => {`,
      `    if (el && !el.open) el.showModal();`,
      `  }}`,
      `  role="alertdialog"`,
      `  aria-label=${attr(o.title)}`,
      `  // Esc — 보내는 중에는 닫지 않는다`,
      `  onCancel={(e) => {`,
      `    e.preventDefault();`,
      `    close();`,
      `  }}`,
      `  className="m-auto w-[90vw] rounded-lg bg-white p-6 text-gray-900 backdrop:bg-black/60 md:w-[400px]"`,
      `>`,
      ...ind(body, 2),
      `</dialog>`,
    ];
}

/** 버튼 → 확인 창 → 보내기. 오류는 창 안에 보이고, 보내는 중에는 닫히지 않는다 */
function confirmView(c: Ctx, ui: Ui, o: { inner: string; exp: string; sig: string; label: string }): string[] {
  const { label } = o;
  const title = shortDesc(c) || label;
  const which = c.ids.map((i) => `${jsxText(i.label)} {${i.key}}`).join(' · ');
  const popup = confirmPopup(ui, {
    title,
    text: `${which ? `${which} — ` : ''}${c.spec.method === 'DELETE' ? '삭제할까요?' : '진행할까요?'}`,
    error: `{error && <p role="alert" className="mt-2 text-sm text-red-600">{error.message}</p>}`,
    label,
    run: '() => submit()',
  });
  return [
    `/** ${c.input.description || label} — ${label} 버튼 → 확인 창 → 보내기 */`,
    `${o.exp}function ${o.inner}(${o.sig}) {`,
    `  const [confirming, setConfirming] = useState(false);`,
    `  const { submit, reset, isPending, error } = ${c.n.hook}({`,
    ...c.ids.map((i) => `    ${i.key},`),
    `    onSuccess: (${passesResult(c) ? 'result' : ''}) => {`,
    `      setConfirming(false);`,
    `      onSuccess?.(${passesResult(c) ? 'result' : ''});`,
    `    },`,
    `  });`,
    `  const open = () => {`,
    `    reset(); // 앞에서 난 오류를 지우고 연다`,
    `    setConfirming(true);`,
    `  };`,
    `  const close = () => {`,
    `    if (!isPending) setConfirming(false);`,
    `  };`,
    '',
    `  return (`,
    `    <>`,
    ...ind(button(ui, label, { onClick: 'open' }), 6),
    `      {confirming && (`,
    ...ind(popup, 8),
    `      )}`,
    `    </>`,
    `  );`,
    `}`,
  ];
}

/** 확인 부품을 받는 자리 — 화면 조각끼리는 서로 가져올 수 없어 페이지가 넘긴다 */
function checkProps(k: FormChecks): NonNullable<ViewOptions['props']> {
  const v = k.verify;
  return [
    ...(k.unique ? [{ name: 'renderCheck', type: '(value: string, onPassed: (value: string) => void) => ReactNode', doc: '중복 확인 버튼 — 지금 적은 값을 받아, 쓸 수 있으면 그 값으로 onPassed 를 부른다', required: true }] : []),
    ...(v ? [{ name: 'renderVerify', type: `(onChange: (verified: ${verifiedType(v)} | null) => void) => ReactNode`, doc: '휴대폰 인증 — 끝나면 채울 값을, 번호를 바꾸면 null 을 넘긴다', required: true }] : []),
  ];
}
const verifiedType = (v: NonNullable<FormChecks['verify']>) => `{ ${[v.phone ? 'phone: string' : '', v.token ? 'token: string' : ''].filter(Boolean).join('; ')} }`;

/** 확인이 딸린 폼 — 남은 확인이 없어야 보낸다. 확인한 뒤 값을 고치면 그 확인은 저절로 풀린다 (통과한 값과 지금 값을 견준다) */
function checksView(c: Ctx, ui: Ui, o: { inner: string; exp: string; view: string; sig: string; checks: FormChecks; drawn: FieldInfo[]; react: string[]; label: string; hasFile: boolean; dirtyGate: boolean }): string[] {
  const n = c.n;
  const k = o.checks;
  const label = k.submit ?? o.label;
  const rhf = c.flavor === 'rhf';
  const res = passesResult(c) ? 'result' : '';
  const info = (key?: string) => (key ? c.fields.find((i) => i.key === key) : undefined);
  const val = (key: string) => at('values', info(key)!.path);
  const put = (key: string, x: string) => (rhf ? `form.setValue(${q(key)}, ${x}, { shouldDirty: true })` : `setField(${q(key)}, ${x})`);
  const v = k.verify;
  const terms = k.terms ?? [];
  const hidden = new Set([v?.phone, v?.token, ...terms.map((t) => t.key)].filter((x): x is string => !!x));
  const spot = v?.phone ?? v?.token;
  const own = !!k.again && !k.again.into;
  const again = k.again?.into ? val(k.again.into) : 'again';
  const name = (key: string) => jsxText(info(key)!.label);
  o.react.push('useState', 'type FormEvent', ...(k.unique || v ? ['type ReactNode'] : []));
  const mismatch = k.again ? `{${again} !== '' && ${again} !== ${val(k.again.key)} && <span role="alert" className="text-xs text-red-600">${josa(name(k.again.key), '과', '와')} 다릅니다.</span>}` : '';
  const type = 'type="password" autoComplete="new-password"';
  const againLabel = k.again ? `${info(k.again.key)!.label} 확인 *` : '';
  const againField = ui.kit === 'sharedui'
    ? [`<Field label=${attr(againLabel)}>`, `  <TextInput size="sm" ${type} aria-label=${attr(againLabel.replace(' *', ''))} value={again} onChange={(e) => setAgain(e.target.value)} />`, `  ${mismatch}`, '</Field>']
    : ['<label className="flex flex-col gap-1">', `  <span className="${TITLE}">${jsxText(againLabel)}</span>`, `  <input ${type} value={again} onChange={(e) => setAgain(e.target.value)} className="${INPUT}" />`, `  ${mismatch}`, '</label>'];
  if (own && ui.kit === 'sharedui') ui.used.add('Field').add('TextInput');
  const fields = o.drawn.flatMap((i) => {
    if (i.key === spot) return ['<div className="flex flex-col gap-1">', `  <span className="${ui.kit === 'sharedui' ? 'text-2xs text-gray-700 font-semi' : TITLE}">휴대폰 인증 *</span>`, '  <div key={round}>{renderVerify(setVerifiedValue)}</div>', '</div>'];
    if (hidden.has(i.key)) return [];
    return [
      ...fieldJsx(c, i, ui),
      ...(i.key === k.unique ? [`{renderCheck(${val(i.key)}.trim(), setPassed)}`] : []),
      ...(k.again?.into === i.key ? [mismatch] : []),
      ...(own && k.again!.key === i.key ? againField : []),
    ];
  });
  const box = (checked: string, change: string, label: string) => [
    '<label className="flex min-h-11 items-center gap-2 text-sm md:min-h-0">',
    `  <input type="checkbox" checked={${checked}} onChange={${change}} />`,
    `  <span>${label}</span>`,
    '</label>',
  ];
  const left = [
    ...(k.unique ? [`passed === '' || passed !== ${val(k.unique)}.trim() ? ${q(`${info(k.unique)!.label} 중복 확인`)} : ''`] : []),
    ...(v ? ["verified ? '' : '휴대폰 인증'"] : []),
    ...(k.again ? [`${again} === ${val(k.again.key)} && ${again} !== '' ? '' : ${q(`${info(k.again.key)!.label} 확인`)}`] : []),
    ...(terms.some((t) => t.required) ? ["TERMS.every((t, i) => !t.required || agreed.includes(i)) ? '' : '필수 약관 동의'"] : []),
  ];
  const reg = fields.some((l) => l.includes('register(')) ? 'register, ' : '';
  const keyed = terms.some((t) => t.key);
  const setTerm = keyed ? '      setTerm(i, on);' : '';
  return [
    ...(terms.length ? ['/** 약관 — 글은 프로젝트의 것으로 바꾸고, 자세히 볼 곳을 이어 주세요 */', 'const TERMS = [', ...terms.map((t) => `  { label: ${q(t.label)}, required: ${t.required} },`), '];', ''] : []),
    `/** ${c.input.description || '입력'} — 남은 확인이 없어야 "${label}" 를 누를 수 있다 */`,
    `${o.exp}function ${o.inner}(${o.sig}) {`,
    ...(k.unique ? [`  /** 중복 확인을 통과한 값 — 적은 값을 고치면 달라져 저절로 풀린다 */`, "  const [passed, setPassed] = useState('');"] : []),
    ...(v ? ['  const [verified, setVerified] = useState(false);', '  /** 보낸 뒤 인증을 처음부터 다시 */', '  const [round, setRound] = useState(0);'] : []),
    ...(own ? ["  const [again, setAgain] = useState('');"] : []),
    ...(terms.length ? ['  /** 동의한 약관의 차례 */', '  const [agreed, setAgreed] = useState<number[]>([]);'] : []),
    `  const { ${rhf ? 'form' : 'values, errors, setField'}, submit, isPending, error${o.dirtyGate ? ', isDirty' : ''} } = ${n.hook}({`,
    ...c.ids.map((i) => `    ${i.key},`),
    `    onSuccess: (${res}) => {`,
    ...(k.unique ? ["      setPassed('');"] : []),
    ...(v ? ['      setVerified(false);', '      setRound((r) => r + 1);'] : []),
    ...(own ? ["      setAgain('');"] : []),
    ...(terms.length ? ['      setAgreed([]);'] : []),
    `      onSuccess?.(${res});`,
    '    },',
    '  });',
    ...(rhf ? [`  const { ${reg}formState: { errors${o.hasFile ? ', isSubmitted' : ''} } } = form;`, '  const values = form.watch();'] : []),
    ...(v
      ? [
          `  const setVerifiedValue = (x: ${verifiedType(v)} | null) => {`,
          '    setVerified(x !== null);',
          ...(v.phone ? [`    ${put(v.phone, "x?.phone ?? ''")};`] : []),
          ...(v.token ? [`    ${put(v.token, "x?.token ?? ''")};`] : []),
          '  };',
        ]
      : []),
    ...(terms.length
      ? [
          ...(keyed ? ['  /** 약관마다 요청에 보내는 값 */', '  const setTerm = (i: number, on: boolean) => {', ...terms.flatMap((t, i) => (t.key ? [`    if (i === ${i}) ${put(t.key, 'on')};`] : [])), '  };'] : []),
          '  const agree = (list: number[], on: boolean) => {',
          ...(setTerm ? ['    for (const i of list) {', setTerm, '    }'] : []),
          '    setAgreed((prev) => [...prev.filter((i) => !list.includes(i)), ...(on ? list : [])]);',
          '  };',
        ]
      : []),
    '  /** 남은 확인 */',
    '  const left = [',
    ...left.map((l) => `    ${l},`),
    '  ].filter(Boolean);',
    '  const save = (e: FormEvent) => {',
    '    e.preventDefault();',
    '    if (!left.length) submit(e);',
    '  };',
    '',
    '  return (',
    '    <form onSubmit={save} noValidate className="flex flex-col gap-3">',
    ...ind(fields, 6),
    ...(terms.length
      ? [
          `      <fieldset className="flex flex-col gap-2 rounded border border-gray-200 p-3">`,
          `        <legend className="px-1 ${TITLE}">약관</legend>`,
          ...(terms.length > 1 ? ind(box('agreed.length === TERMS.length', '(e) => agree(TERMS.map((_, i) => i), e.target.checked)', '<b>모두 동의</b>'), 8) : []),
          '        {TERMS.map((t, i) => (',
          ...ind(box('agreed.includes(i)', '(e) => agree([i], e.target.checked)', "{t.label} ({t.required ? '필수' : '선택'})").map((l, i) => (i === 0 ? l.replace('<label', '<label key={t.label}') : l)), 10),
          '        ))}',
          '      </fieldset>',
        ]
      : []),
    '      {error && <p role="alert" className="text-sm text-red-600">{error.message}</p>}',
    '      {left.length > 0 && <p className="text-xs text-gray-500">남은 확인: {left.join(\' · \')}</p>}',
    ...ind(button(ui, `{isPending ? '처리 중…' : '${label}'}`, { submit: true, primary: true, wide: true, disabled: `isPending || left.length > 0${o.dirtyGate ? ' || !isDirty' : ''}` }), 6),
    '    </form>',
    '  );',
    '}',
  ];
}

/** 단계마다 그릴 입력칸 — 어느 단계에도 없는 칸은 마지막 단계에, 빈 단계는 뺀다 */
function stepsOf(drawn: FieldInfo[], plan: { title: string; keys: string[] }[]): { title: string; fields: FieldInfo[] }[] {
  const known = new Set(plan.flatMap((s) => s.keys));
  return plan.map((s, k) => ({ title: s.title.trim() || `${k + 1}단계`, fields: drawn.filter((i) => s.keys.includes(i.key) || (k === plan.length - 1 && !known.has(i.key))) })).filter((s) => s.fields.length);
}

/** 단계 입력 — 다음을 누르면 그 단계만 검사하고, 적은 값은 앞뒤로 오가도 남는다. 보내기는 마지막 단계에서 한 번 */
function stepsView(c: Ctx, ui: Ui, o: { inner: string; exp: string; sig: string; steps: { title: string; fields: FieldInfo[] }[]; react: string[]; label: string; hasFile: boolean; dirtyGate: boolean; watch: string[] }): string[] {
  const n = c.n;
  const rhf = c.flavor === 'rhf';
  const res = passesResult(c) ? 'result' : '';
  o.react.push('useRef', 'useState', 'type FormEvent');
  const dirty = o.dirtyGate ? ', isDirty' : '';
  const reg = o.steps.some((s) => s.fields.some((i) => !i.isFile)) ? 'register, ' : '';
  return [
    '/** 단계 — 제목과 그 단계에서 검사할 입력칸 */',
    `const STEPS: { title: string; fields: ${n.field}[] }[] = [`,
    ...o.steps.map((s) => `  { title: ${q(s.title)}, fields: [${s.fields.map((i) => q(i.key)).join(', ')}] },`),
    '];',
    '',
    `/** ${c.input.description || '입력'} — ${o.steps.length}단계로 나눠 적고 마지막에 한 번 보낸다 */`,
    `${o.exp}function ${o.inner}(${o.sig}) {`,
    '  const [step, setStep] = useState(0);',
    '  const title = useRef<HTMLParagraphElement>(null);',
    `  const { ${rhf ? 'form' : 'values, errors: sent, setField'}, submit, isPending, error${dirty} } = ${n.hook}({`,
    ...c.ids.map((i) => `    ${i.key},`),
    `    onSuccess: (${res}) => {`,
    '      setStep(0);',
    `      onSuccess?.(${res});`,
    '    },',
    '  });',
    ...(rhf
      ? [`  const { ${reg}formState: { errors${o.hasFile ? ', isSubmitted' : ''} } } = form;`]
      : [
          '  // 다음을 눌러 틀린 칸이 나온 뒤에는 고칠 때마다 다시 본다',
          '  const [checked, setChecked] = useState(false);',
          `  const result = ${n.parse}(values);`,
          '  const found = result.ok ? {} : result.errors;',
          '  const errors = checked ? { ...sent, ...found } : sent;',
        ]),
    ...o.watch,
    `  const wrong = STEPS.findIndex((s, i) => i !== step && s.fields.some((f) => ${rhf ? 'form.getFieldState(f, form.formState).invalid' : 'sent[f]'}));`,
    '',
    '  const go = (to: number) => {',
    ...(rhf ? [] : ['    setChecked(false);']),
    '    setStep(to);',
    '    title.current?.focus(); // 화면 낭독기 · 키보드가 새 단계의 처음부터 이어 가게',
    '  };',
    ...(rhf
      ? ['  const next = async (e: FormEvent) => {', '    e.preventDefault();', '    if (await form.trigger(STEPS[step].fields)) go(step + 1);', '  };']
      : ['  const next = (e: FormEvent) => {', '    e.preventDefault();', '    if (STEPS[step].fields.some((f) => found[f])) setChecked(true);', '    else go(step + 1);', '  };']),
    '',
    '  return (',
    '    <form onSubmit={step < STEPS.length - 1 ? next : submit} noValidate className="flex min-w-0 flex-col gap-4">',
    '      <ol className="flex gap-2 text-xs md:text-sm">',
    '        {STEPS.map((s, i) => (',
    "          <li key={s.title} aria-current={i === step ? 'step' : undefined} className={`min-w-0 flex-1 truncate border-t-2 pt-2 ${i <= step ? 'border-blue-700 font-semibold text-blue-700' : 'border-gray-200 text-gray-500'}`}>",
    '            {i + 1}. {s.title}',
    '          </li>',
    '        ))}',
    '      </ol>',
    '      <p ref={title} tabIndex={-1} className="font-semibold outline-none">',
    '        {STEPS[step].title} <span className="text-sm font-normal text-gray-500">({step + 1} / {STEPS.length})</span>',
    '      </p>',
    ...o.steps.flatMap((s, k) => [`      {step === ${k} && (`, '        <div className="flex flex-col gap-3">', ...ind(s.fields.flatMap((i) => fieldJsx(c, i, ui)), 10), '        </div>', '      )}']),
    '      {wrong >= 0 && (',
    '        <button type="button" onClick={() => go(wrong)} className="self-start text-sm text-red-600 underline">',
    '          {wrong + 1}단계 &quot;{STEPS[wrong].title}&quot; 에 고칠 것이 있습니다',
    '        </button>',
    '      )}',
    '      {error && <p role="alert" className="text-sm text-red-600">{error.message}</p>}',
    '      <div className="flex gap-2">',
    '        {step > 0 && (',
    ...ind(button(ui, '이전', { onClick: '() => go(step - 1)', wide: true }), 10),
    '        )}',
    ...ind(button(ui, `{step < STEPS.length - 1 ? '다음' : isPending ? '처리 중…' : '${o.label}'}`, { submit: true, primary: true, wide: true, disabled: `isPending${o.dirtyGate ? ' || (step === STEPS.length - 1 && !isDirty)' : ''}` }), 8),
    '      </div>',
    '    </form>',
    '  );',
    '}',
  ];
}

export function viewParts(c: Ctx, screenProvider?: string, opts: ViewOptions = {}): ViewParts {
  const login = isLogin(c);
  const source = opts.source;
  const direct = isDirectForm(c.input) || !!source || (!!opts.open && c.kind === 'form');
  const provider = direct ? undefined : screenProvider;
  // 다른 항목으로 바뀌면 쓰던 입력을 버리고 새로 그린다 (앞 상품에 쓰던 값이 다음 상품에 저장되지 않게)
  const keyed = (c.level >= 3 || !!source) && c.ids.length > 0 && !c.bare;
  const own: NonNullable<ViewOptions['props']> = [
    ...c.ids.map((i) => ({ name: i.key, type: i.dataTs, doc: `${i.label}${keyed || c.bare ? '' : ' — 다른 항목으로 바꿀 때는 key 도 함께 바꾼다 (쓰던 입력이 남지 않게)'}`, required: true })),
    ...(direct && !source && opts.checks ? checkProps(opts.checks) : []),
    ...(direct ? [{ name: 'onSuccess', type: passesResult(c) ? `(result: ${c.n.saved}) => void` : '() => void', doc: login ? '로그인한 뒤 할 일 (화면 이동 등)' : '끝난 뒤 할 일 (목록으로 이동 등)' }] : []),
  ];
  const hookTypes = direct && passesResult(c) ? [c.n.saved] : [];
  const n = c.n;
  const ui: Ui = { kit: opts.kit ?? 'tailwind', used: new Set() };
  const shared = ui.kit === 'sharedui';
  const view = opts.name ?? n.view;
  const rhf = c.flavor === 'rhf';
  const L1 = c.level === 1;
  const skip = new Set(opts.skip ?? []);
  const drawn = c.fields.filter((i) => !skip.has(i.key));
  const fields = drawn.flatMap((i) => fieldJsx(c, i, ui));
  const react: string[] = [];
  const model = fields.some((l) => l.includes(`${c.n.when}`)) ? [c.n.when] : [];
  /** react-hook-form 은 조건을 볼 지금 값을 따로 읽는다 */
  const watchLine = rhf && model.length ? ['  // 입력칸 조건을 볼 지금 값', '  const values = form.watch();'] : [];
  const hasFile = c.fields.some((i) => i.isFile && !skip.has(i.key));
  if (hasFile) react.push('useRef', 'type ChangeEvent');
  const wrapSuspense = !L1 && c.kind === 'search' && c.store === 'query' && c.level >= 3;
  const inner = provider || wrapSuspense || keyed || source ? `${view}Inner` : view;
  const gp = withProps(c, gateProps(c), [...own, ...(opts.props ?? [])]);
  const idKey = keyed ? (c.ids.length > 1 ? `\`${c.ids.map((i) => `\${${i.key}}`).join('/')}\`` : c.ids[0].key) : source ? 'true' : '';
  const keyAttr = keyed ? ` key={${idKey}}` : '';
  const props = gp.decl.length && view !== n.view ? { ...gp, decl: gp.decl.map((l) => l.replace(`${n.view}Props`, `${view}Props`)), sig: gp.sig.replace(`${n.view}Props`, `${view}Props`) } : gp;
  const out: string[] = [...props.decl];
  if (source && !provider) react.push('useState');
  if ((keyed || source) && !provider)
    out.push(
      `/** 화면 — ${[source ? '지금 값을 조회해 입력칸을 채운다' : '', keyed ? `${c.ids.map((i) => i.key).join(' · ')} 이(가) 바뀌면 입력을 새로 시작한다` : ''].filter(Boolean).join('. ')} */`,
      `export function ${view}(${props.sig}) {`,
      ...(source
        ? [
            source.query,
            // 캐시에 남은 옛값(저장하기 전 값)으로 열면 그 값이 그대로 다시 저장된다. 한 번 연 뒤에는 뒤에서 다시 조회해도 쓰던 입력을 지킨다
            '  // 조회가 끝난 뒤에 폼을 연다 — 캐시에 남은 옛값으로 시작하지 않게',
            `  const [opened, setOpened] = useState<${!keyed ? 'true' : c.ids.length > 1 ? 'string' : c.ids[0].dataTs} | null>(null);`,
            `  if (opened !== ${idKey} && data !== undefined && !isFetching && !isError) setOpened(${idKey});`,
            // 뒤에서 다시 조회하다 실패해도 쓰던 폼은 지우지 않는다 (data 가 있으면 그대로)
            ...source.guards(idKey),
            '',
            '  // 응답 → 입력칸 값 (숫자도 글자로). 폼은 처음 한 번만 읽는다',
            `  const initial: ${n.values} = {`,
            ...source.initial,
            '  };',
            `  return <${inner}${keyAttr}${props.pass} initial={initial} />;`,
          ]
        : [`  return <${inner}${keyAttr}${props.pass} />;`]),
      `}`,
      '',
    );
  if (provider || wrapSuspense) {
    if (wrapSuspense) react.push('Suspense');
    out.push(
      `/** 화면 — ${provider ? `${provider} 로 화면 상태를 감싼다${keyed ? `. ${c.ids.map((i) => i.key).join(' · ')} 이(가) 바뀌면 입력을 새로 시작한다` : ''}` : 'useSearchParams 를 쓰므로 Suspense 경계 안에서 그린다 (Next.js)'} */`,
      `export function ${view}(${props.sig}) {`,
      `  return (`,
      provider ? `    <${provider}>` : `    <Suspense fallback={null}>`,
      `      <${inner}${keyAttr}${props.pass} />`,
      provider ? `    </${provider}>` : `    </Suspense>`,
      `  );`,
      `}`,
      '',
    );
  }
  const exp = inner === view ? 'export ' : '';
  const note = (t: string) => (shared ? `<p className="text-sm text-gray-500">${jsxText(t)}</p>` : `<p className="text-sm text-gray-500">${t}</p>`);
  if (c.kind === 'search') {
    const formOut = rhf ? '{ form, submit, reset }' : '{ values, errors, setField, submit, reset }';
    const head = L1
      ? [`  const [applied, setApplied] = useState<${n.data} | null>(null);`, `  const ${formOut} = ${n.hook}({ onSearch: setApplied, onReset: () => setApplied(null) });`]
      : [
          `  const screen = ${n.screen}();`,
          ...(c.level >= 3
            ? [`  // 화면 상태의 조건 → 입력칸 값 (조건이 바뀔 때만 새로 만든다)`, `  const initial = useMemo(() => (screen.applied ? ${n.toValues}(screen.applied) : null), [screen.applied]);`]
            : []),
          `  const ${formOut} = ${n.hook}({ ${c.level >= 3 ? 'initial, ' : ''}onSearch: screen.apply, onReset: screen.reset });`,
        ];
    if (L1) react.push('useState');
    else if (c.level >= 3) react.push('useMemo');
    if (!opts.result && c.spec.respKind === 'blob') react.push('useEffect', 'useState');
    const applied = L1 ? 'applied' : 'screen.applied';
    const result = opts.result ? opts.result(applied) : `<${n.result} data={${applied}}${gp.pass} />`;
    out.push(
      `/** ${c.input.description || '검색'} — 조건 입력 → 검색 → 결과 */`,
      `${exp}function ${inner}(${props.sig}) {`,
      ...head,
      ...(rhf ? [`  const { register, formState: { errors } } = form;`] : []),
      ...watchLine,
      '',
      `  return (`,
      `    <section className="flex flex-col gap-4">`,
      // 칸은 위 맞춤 — 에러 줄이 생겨도 다른 칸 · 버튼이 따라 내려가지 않게. 버튼은 칸 아래 줄에
      `      <form onSubmit={submit} noValidate className="flex flex-col gap-3">`,
      `        <div className="flex flex-wrap items-start gap-3">`,
      ...ind(fields, 10),
      `        </div>`,
      `        <div className="flex gap-2">`,
      ...ind([...button(ui, '검색', { submit: true, primary: true }), ...button(ui, '초기화', { onClick: 'reset' })], 10),
      `        </div>`,
      `      </form>`,
      opts.always ? `      ${result}` : `      {${applied} ? ${result} : ${note(opts.idle ?? '조건을 넣고 검색하세요.')}}`,
      `    </section>`,
      `  );`,
      `}`,
      ...(opts.result ? [] : ['', ...resultLines(c)]),
    );
    return { body: out, react, shared: ui.used, model, hookTypes };
  }
  const dirtyGate = c.level >= 4 && !c.bare;
  const dirty = dirtyGate ? ', isDirty' : '';
  const formOut = c.bare ? '{ submit, isPending, error }' : rhf ? `{ form, submit, isPending, error${dirty} }` : `{ values, errors, setField, submit, isPending, error${dirty} }`;
  const confirm = needsConfirm(c);
  const args = [...c.ids.map((i) => i.key), ...(source ? ['initial'] : []), ...(direct ? ['onSuccess'] : L1 ? [] : ['onSuccess: screen.saved'])];
  const hookArg = args.length ? `{ ${args.join(', ')} }` : '';
  const label = submitLabel(c);
  if (confirm) {
    react.push('useState');
    out.push(...confirmView(c, ui, { inner, exp, sig: props.sig, label }));
    return { body: out, react, shared: ui.used, model, hookTypes };
  }
  const steps = c.kind === 'form' && direct && opts.steps ? stepsOf(drawn, opts.steps) : [];
  if (steps.length > 1) {
    out.push(...stepsView(c, ui, { inner, exp, sig: props.sig, steps, react, label, hasFile, dirtyGate, watch: watchLine }));
    if (hasFile) out.push('', ...fileInputDecl(ui));
    return { body: out, react, shared: ui.used, model: rhf ? model : [...model, n.parse], hookTypes, modelTypes: [n.field] };
  }
  if (c.kind === 'form' && direct && !source && opts.checks) {
    out.push(...checksView(c, ui, { inner, exp, view, sig: props.sig, checks: opts.checks, drawn, react, label, hasFile, dirtyGate }));
    if (hasFile) out.push('', ...fileInputDecl(ui));
    return { body: out, react, shared: ui.used, model, hookTypes };
  }
  const formJsx = [
    `<form onSubmit={submit} noValidate className="flex flex-col gap-3">`,
    ...ind(fields, 2),
    `  {error && <p role="alert" className="text-sm text-red-600">{error.message}</p>}`,
    ...ind(
      shared
        ? button(ui, `{isPending ? '처리 중…' : '${label}'}`, { submit: true, primary: true, disabled: `isPending${dirtyGate ? ' || !isDirty' : ''}` })
        : [
            `<button type="submit" disabled={isPending${dirtyGate ? ' || !isDirty' : ''}} className="h-9 rounded bg-blue-700 px-4 text-white disabled:opacity-50">`,
            `  {isPending ? '처리 중…' : '${label}'}`,
            `</button>`,
          ],
      2,
    ),
    `</form>`,
  ];
  out.push(
    `/** ${c.input.description || '입력'} — ${c.bare ? `${label} 버튼` : `입력 → 검증 → ${label}`} */`,
    `${exp}function ${inner}(${source ? `${props.sig.replace(/ \}: .*$/, ', initial }')}: ${view}Props & { initial: ${n.values} }` : props.sig}) {`,
    ...(L1 || direct ? [] : [`  const screen = ${n.screen}();`]),
    `  const ${formOut} = ${n.hook}(${hookArg});`,
    ...(rhf && !c.bare ? [`  const { ${fields.some((l) => l.includes('register(')) ? 'register, ' : ''}formState: { errors${hasFile ? ', isSubmitted' : ''} } } = form;`] : []),
    ...watchLine,
    '',
    `  return (`,
    ...(L1 || direct
      ? ind(formJsx, 4)
      : [
          `    <section className="flex flex-col gap-4">`,
          `      <div className="flex items-center gap-3">`,
          ...ind(button(ui, `{screen.isOpen ? '닫기' : '입력 열기'}`, { onClick: 'screen.isOpen ? screen.close : screen.open' }), 8),
          `        <span className="text-sm text-gray-500">저장 {screen.savedCount}번</span>`,
          `      </div>`,
          `      {screen.isOpen && (`,
          ...ind(formJsx, 8),
          `      )}`,
          `    </section>`,
        ]),
    `  );`,
    `}`,
  );
  if (hasFile) out.push('', ...fileInputDecl(ui));
  return { body: out, react, shared: ui.used, model, hookTypes };
}
