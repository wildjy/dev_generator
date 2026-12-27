/**
 * 폼 화면 — 폼 훅 · 화면 상태 훅을 쓰는 컴포넌트.
 * 2단계 상태 · 폼은 최소 마크업(Tailwind) 화면 예시를, 3단계 UI 컴포넌트는 같은 구조를 sharedUI 부품으로 만든다 (kit).
 */
import { at, type FieldInfo, isIdent } from './fields';
import { ind, jsxText, responseView } from '../respView';
import { FILE_VIEW, fileViewDecl, type UsageFlavor } from '../viewKit';
import { type Ctx, gateProps } from './ctx';
import { CONTROL_HEIGHT, CONTROL_MIN_HEIGHT } from '@/shared/ui/sharedUI/common/controlSize';

const q = (s: string) => `'${s.replace(/'/g, "\\'")}'`;
/** JSX 속성 값 */
const attr = (s: string) => JSON.stringify(s);
const SUBMIT: Record<string, string> = { POST: '등록', PUT: '저장', PATCH: '저장', DELETE: '삭제' };
/** 입력칸 · 선택 상자 · 버튼 높이를 h-9 로 맞춰 한 줄에 놓일 때 어긋나지 않게 한다 (여러 줄 입력은 py-2) */
const INPUT = 'h-9 rounded border border-gray-300 px-3';
const TEXTAREA = 'rounded border border-gray-300 px-3 py-2';
/** 칸 제목 글자 (legend 는 flex gap 이 안 붙으므로 mb-1 을 더해 span + gap-1 과 같은 높이로) */
const TITLE = 'text-sm font-semibold';

/** 화면 부품 — Tailwind(2단계 화면 예시) / sharedUI(3단계 입력 · 검색 화면). used = 쓴 sharedUI 부품 (import 를 만든다) */
interface Ui {
  kit: UsageFlavor;
  used: Set<string>;
}

/** 버튼 — primary = 제출 (sharedUI Button 은 type="submit" 만 제출 버튼으로 그린다) */
function button(ui: Ui, label: string, o: { submit?: boolean; onClick?: string; disabled?: string; primary?: boolean }): string[] {
  if (ui.kit === 'sharedui') {
    ui.used.add('Button');
    const props = [o.submit ? 'type="submit"' : '', 'size="sm"', `mode="${o.primary ? 'primary' : 'tertiary'}"`, o.onClick ? `onClick={${o.onClick}}` : '', o.disabled ? `disabled={${o.disabled}}` : '']
      .filter(Boolean)
      .join(' ');
    return [`<Button ${props}>`, `  ${label}`, `</Button>`];
  }
  const cls = o.primary ? `h-9 rounded bg-blue-700 px-4 text-white${o.disabled ? ' disabled:opacity-50' : ''}` : 'h-9 rounded border px-4';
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
  const inRow = c.kind === 'search';
  const rhf = c.flavor === 'rhf';
  const key = i.key;
  const v = at('values', i.path);
  const seg = (p: string) => (isIdent(p) ? p : `[${q(p)}]`);
  const err = rhf ? `errors.${i.path.map(seg).join('?.')}?.message`.replace('.[', '[').replace(/\?\.\[/g, '?.[') : `errors[${q(key)}]`;
  const reg = `{...register(${q(key)})}`;
  const set = (val: string) => `onChange={(e) => setField(${q(key)}, ${val})}`;
  const label = `${i.label}${i.f.required && i.f.type !== 'boolean' ? ' *' : ''}`;
  const errLine = `  {${err} && <span role="alert" className="text-xs text-red-600">{${err}}</span>}`;
  const opts = i.opts.map(String);
  const control = (i.f.control === 'select' || i.f.control === 'radio' || i.f.control === 'checks') && !opts.length ? (i.isArr ? 'list' : 'text') : i.f.control;
  if (ui.kit === 'sharedui') return sharedField(ui, { control, label, title: i.label, inRow, rhf, key, v, reg, set, errLine, opts });
  // 가로 배치(검색)는 다른 칸처럼 제목 줄 + 입력 줄, 세로 배치(입력 폼)는 체크박스 옆에 글자
  if (control === 'checkbox' && inRow)
    return [
      `<label className="flex flex-col gap-1">`,
      `  <span className="${TITLE}">${i.label}</span>`,
      `  <span className="flex h-9 items-center">`,
      `    <input type="checkbox" ${rhf ? reg : `checked={${v}} ${set('e.target.checked')}`} />`,
      `  </span>`,
      errLine,
      `</label>`,
    ];
  if (control === 'checkbox')
    return [`<label className="flex items-center gap-2">`, `  <input type="checkbox" ${rhf ? reg : `checked={${v}} ${set('e.target.checked')}`} />`, `  <span>${i.label}</span>`, `</label>`];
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
      errLine,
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
    const type = control === 'date' ? 'date' : control === 'number' ? 'number' : 'text';
    const ph = control === 'list' ? ` placeholder="쉼표로 구분"` : '';
    input = [`  <input type="${type}"${ph} ${rhf ? reg : `value={${v}} ${set('e.target.value')}`} className="${INPUT}" />`];
  }
  return [`<label className="flex flex-col gap-1">`, `  <span className="${TITLE}">${label}</span>`, ...input, errLine, `</label>`];
}

/**
 * sharedUI 입력칸 — Field(제목 + 칸) 안에 TextInput · TextArea · Select · Radio · CheckBox.
 * 크기: 한 줄 부품(Button · TextInput · Select)은 모두 size="sm", 체크박스 · 라디오 줄도 같은 높이(CONTROL_HEIGHT.sm) — 검색 줄에서 버튼과 높이가 맞는다.
 * react-hook-form 은 register 를 그대로 펼친다 (React 19 — 부품이 ref 를 input 에 넘김).
 */
function sharedField(
  ui: Ui,
  o: { control: string; label: string; title: string; inRow: boolean; rhf: boolean; key: string; v: string; reg: string; set: (val: string) => string; errLine: string; opts: string[] },
): string[] {
  const { control, rhf, key, v, reg, set, errLine, opts } = o;
  const use = (...names: string[]) => names.forEach((n) => ui.used.add(n));
  const field = (body: string[], label = o.label) => (use('Field'), [`<Field label=${attr(label)}${o.inRow ? ' addClass="min-w-40"' : ''}>`, ...body, errLine, `</Field>`]);
  if (control === 'checkbox') {
    use('CheckBox');
    const box = `<CheckBox label=${attr(o.title)} ${rhf ? reg : `checked={${v}} ${set('e.target.checked')}`} />`;
    return o.inRow ? field([`  <span className="flex ${CONTROL_HEIGHT.sm} items-center">`, `    ${box}`, `  </span>`], o.title) : [box];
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
  const type = control === 'date' ? 'date' : control === 'number' ? 'number' : 'text';
  const ph = control === 'list' ? ` placeholder="쉼표로 구분"` : '';
  return field([`  <TextInput size="sm" type="${type}"${ph} aria-label=${attr(o.title)} ${rhf ? reg : `value={${v}} ${set('e.target.value')}`} />`]);
}

export interface ViewParts {
  /** 컴포넌트 코드 (import 제외) */
  body: string[];
  /** 필요한 import (react 이름 · 그 밖의 줄) */
  react: string[];
  /** 쓴 sharedUI 부품 (kit = sharedui) */
  shared: Set<string>;
}

export interface ViewOptions {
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
  props?: { name: string; type: string; doc: string }[];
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
            ? `  const query = useQuery({ queryKey: [${q(c.spec.fnName)}, ...args], queryFn: () => ${c.spec.fnName}(...args), enabled: !!${g} });`
            : `  const query = useQuery({ queryKey: [${q(c.spec.fnName)}, ...args], queryFn: () => ${c.spec.fnName}(...args) });`,
        ]
      : c.level >= 4
        ? [`  const query = ${c.spec.hookName}(${n.toArgs}(data)${g ? `, ${g}` : ''});`]
        : [`  const query = ${c.spec.hookName}(...${n.toArgs}(data${g ? `, ${g}` : ''}));`];
  return [
    `/** 검색 결과 — 조건이 정해진 뒤에만 그린다 (조건 없이 조회 훅이 돌지 않게)${g ? ` · ${g} 값이 비면 요청하지 않는다` : ''} */`,
    `function ${n.result}({ data${g ? `, ${g}` : ''} }: { data: ${n.data}${g ? `; ${g}: string` : ''} }) {`,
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
  const lines = extra.flatMap((p) => [`  /** ${p.doc} */`, `  ${p.name}?: ${p.type};`]);
  const at = gp.decl.lastIndexOf('}');
  return {
    decl: at < 0 ? [`export interface ${type} {`, ...lines, '}', ''] : [...gp.decl.slice(0, at), ...lines, ...gp.decl.slice(at)],
    sig: `{ ${names.join(', ')} }: ${type}`,
    pass: names.map((n) => ` ${n}={${n}}`).join(''),
  };
}

export function viewParts(c: Ctx, provider?: string, opts: ViewOptions = {}): ViewParts {
  const n = c.n;
  const ui: Ui = { kit: opts.kit ?? 'tailwind', used: new Set() };
  const shared = ui.kit === 'sharedui';
  const view = opts.name ?? n.view;
  const rhf = c.flavor === 'rhf';
  const L1 = c.level === 1;
  const skip = new Set(opts.skip ?? []);
  const fields = c.fields.filter((i) => !skip.has(i.key)).flatMap((i) => fieldJsx(c, i, ui));
  const react: string[] = [];
  const wrapSuspense = !L1 && c.kind === 'search' && c.store === 'query' && c.level >= 3;
  const inner = provider || wrapSuspense ? `${view}Inner` : view;
  const gp = withProps(c, gateProps(c), opts.props ?? []);
  const props = gp.decl.length && view !== n.view ? { ...gp, decl: gp.decl.map((l) => l.replace(`${n.view}Props`, `${view}Props`)), sig: gp.sig.replace(`${n.view}Props`, `${view}Props`) } : gp;
  const out: string[] = [...props.decl];
  if (provider || wrapSuspense) {
    if (wrapSuspense) react.push('Suspense');
    out.push(
      `/** 화면 — ${provider ? `${provider} 로 화면 상태를 감싼다` : 'useSearchParams 를 쓰므로 Suspense 경계 안에서 그린다 (Next.js)'} */`,
      `export function ${view}(${props.sig}) {`,
      `  return (`,
      provider ? `    <${provider}>` : `    <Suspense fallback={null}>`,
      `      <${inner}${props.pass} />`,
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
    return { body: out, react, shared: ui.used };
  }
  const dirty = c.level >= 4 ? ', isDirty' : '';
  const formOut = rhf ? `{ form, submit, isPending, error${dirty} }` : `{ values, errors, setField, submit, isPending, error${dirty} }`;
  const label = SUBMIT[c.spec.method] ?? '저장';
  const formJsx = [
    `<form onSubmit={submit} noValidate className="flex flex-col gap-3">`,
    ...ind(fields, 2),
    `  {error && <p role="alert" className="text-sm text-red-600">{error.message}</p>}`,
    ...ind(
      shared
        ? button(ui, `{isPending ? '처리 중…' : '${label}'}`, { submit: true, primary: true, disabled: `isPending${c.level >= 4 ? ' || !isDirty' : ''}` })
        : [
            `<button type="submit" disabled={isPending${c.level >= 4 ? ' || !isDirty' : ''}} className="h-9 rounded bg-blue-700 px-4 text-white disabled:opacity-50">`,
            `  {isPending ? '처리 중…' : '${label}'}`,
            `</button>`,
          ],
      2,
    ),
    `</form>`,
  ];
  out.push(
    `/** ${c.input.description || '입력'} — 입력 → 검증 → ${label} */`,
    `${exp}function ${inner}() {`,
    ...(L1 ? [] : [`  const screen = ${n.screen}();`]),
    `  const ${formOut} = ${n.hook}(${L1 ? '' : '{ onSuccess: screen.saved }'});`,
    ...(rhf ? [`  const { register, formState: { errors } } = form;`] : []),
    '',
    `  return (`,
    ...(L1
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
  return { body: out, react, shared: ui.used };
}
