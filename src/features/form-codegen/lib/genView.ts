/** 화면 예시 — 폼 훅 · 화면 상태 훅을 쓰는 최소 컴포넌트 (실제 화면 모양은 3단계 UI 컴포넌트에서) */
import { at, type FieldInfo, isIdent } from './fields';
import { ind, responseView } from '@/entities/api';
import { type Ctx, gateProps } from './ctx';

const q = (s: string) => `'${s.replace(/'/g, "\\'")}'`;
/** JSX 속성 값 */
const attr = (s: string) => JSON.stringify(s);
const SUBMIT: Record<string, string> = { POST: '등록', PUT: '저장', PATCH: '저장', DELETE: '삭제' };
/** 입력칸 · 선택 상자 · 버튼 높이를 h-9 로 맞춰 한 줄에 놓일 때 어긋나지 않게 한다 (여러 줄 입력은 py-2) */
const INPUT = 'h-9 rounded border border-gray-300 px-3';
const TEXTAREA = 'rounded border border-gray-300 px-3 py-2';
/** 칸 제목 글자 (legend 는 flex gap 이 안 붙으므로 mb-1 을 더해 span + gap-1 과 같은 높이로) */
const TITLE = 'text-sm font-semibold';

/**
 * 입력칸 하나 (JSX 줄)
 * 모든 칸 = [제목 줄 · 입력 줄(h-9) · 에러 줄] — 검색 폼처럼 칸이 가로로 놓여도 입력 줄 높이가 같고,
 * 에러 줄은 아래로만 늘어나 다른 칸을 밀지 않는다 (폼은 items-start).
 */
function fieldJsx(c: Ctx, i: FieldInfo): string[] {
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

export interface ViewParts {
  /** 컴포넌트 코드 (import 제외) */
  body: string[];
  /** 필요한 import (react 이름 · 그 밖의 줄) */
  react: string[];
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
    ...(c.spec.respKind === 'json' ? ['  return (', ...ind(responseView(c.spec.respModel?.root, 'query.data'), 4), '  );'] : ['  return <pre className="overflow-auto rounded bg-gray-50 p-3 text-xs">{JSON.stringify(query.data, null, 2)}</pre>;']),
    `}`,
  ];
}

export function viewParts(c: Ctx, provider?: string): ViewParts {
  const n = c.n;
  const rhf = c.flavor === 'rhf';
  const L1 = c.level === 1;
  const fields = c.fields.flatMap((i) => fieldJsx(c, i));
  const react: string[] = [];
  const wrapSuspense = !L1 && c.kind === 'search' && c.store === 'query' && c.level >= 3;
  const inner = provider || wrapSuspense ? `${n.view}Inner` : n.view;
  const gp = gateProps(c);
  const out: string[] = [...gp.decl];
  if (provider || wrapSuspense) {
    if (wrapSuspense) react.push('Suspense');
    out.push(
      `/** 화면 — ${provider ? `${provider} 로 화면 상태를 감싼다` : 'useSearchParams 를 쓰므로 Suspense 경계 안에서 그린다 (Next.js)'} */`,
      `export function ${n.view}(${gp.sig}) {`,
      `  return (`,
      provider ? `    <${provider}>` : `    <Suspense fallback={null}>`,
      `      <${inner}${gp.pass} />`,
      provider ? `    </${provider}>` : `    </Suspense>`,
      `  );`,
      `}`,
      '',
    );
  }
  const exp = inner === n.view ? 'export ' : '';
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
    const applied = L1 ? 'applied' : 'screen.applied';
    out.push(
      `/** ${c.input.description || '검색'} — 조건 입력 → 검색 → 결과 */`,
      `${exp}function ${inner}(${gp.sig}) {`,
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
      `          <button type="submit" className="h-9 rounded bg-blue-700 px-4 text-white">검색</button>`,
      `          <button type="button" onClick={reset} className="h-9 rounded border px-4">초기화</button>`,
      `        </div>`,
      `      </form>`,
      `      {${applied} ? <${n.result} data={${applied}}${gp.pass} /> : <p className="text-sm text-gray-500">조건을 넣고 검색하세요.</p>}`,
      `    </section>`,
      `  );`,
      `}`,
      '',
      ...resultLines(c),
    );
    return { body: out, react };
  }
  const dirty = c.level >= 4 ? ', isDirty' : '';
  const formOut = rhf ? `{ form, submit, isPending, error${dirty} }` : `{ values, errors, setField, submit, isPending, error${dirty} }`;
  const label = SUBMIT[c.spec.method] ?? '저장';
  const formJsx = [
    `<form onSubmit={submit} noValidate className="flex flex-col gap-3">`,
    ...ind(fields, 2),
    `  {error && <p role="alert" className="text-sm text-red-600">{error.message}</p>}`,
    `  <button type="submit" disabled={isPending${c.level >= 4 ? ' || !isDirty' : ''}} className="h-9 rounded bg-blue-700 px-4 text-white disabled:opacity-50">`,
    `    {isPending ? '처리 중…' : '${label}'}`,
    `  </button>`,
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
          `        <button type="button" onClick={screen.isOpen ? screen.close : screen.open} className="h-9 rounded border px-4">`,
          `          {screen.isOpen ? '닫기' : '입력 열기'}`,
          `        </button>`,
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
  return { body: out, react };
}
