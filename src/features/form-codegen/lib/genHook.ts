/** 폼 훅 — 입력칸 값 · 오류 · 제출. 입력 폼은 1단계 변경 훅으로 보내고, 검색 폼은 검증한 조건을 onSearch 로 넘긴다 */
import { linkedFields, propKey, tree } from './core';
import { type Ctx, passesResult, takesInitial } from './core';

const q = (s: string) => `'${s}'`;

/** 직접 useState 의 setField (중첩 입력칸이 있으면 점으로 나눠 넣는다) */
function setFieldLines(c: Ctx): string[] {
  const nested = tree(c.fields).some((n) => n.children);
  // 모두 묶음 안의 칸이면(본문 period.from · period.to 뿐) 나누지 않은 이름은 없다
  const flat = tree(c.fields).some((n) => !n.children);
  const body = nested
    ? [
        `    setValues((prev) => {`,
        `      const [head, sub] = name.split('.') as [keyof ${c.n.values}, string${flat ? ' | undefined' : ''}];`,
        ...(flat ? [`      if (sub === undefined) return { ...prev, [head]: value } as ${c.n.values};`] : []),
        `      return { ...prev, [head]: { ...(prev[head] as object), [sub]: value } } as ${c.n.values};`,
        `    });`,
      ]
    : [`    setValues((prev) => ({ ...prev, [name]: value }) as ${c.n.values});`];
  return [
    `  /** 입력칸 하나 바꾸기 — 그 칸의 오류는 지운다 */`,
    `  const setField = (name: ${c.n.field}, value: string | boolean | string[]${hasFile(c) ? ' | File | null | File[]' : ''}) => {`,
    ...body,
    ...(linkedFields(c.fields).size
      ? [`    // 이 칸이 바뀌면 조건이 달라지는 칸의 오류도 지운다`, `    setErrors((prev) => ({ ...prev, [name]: undefined, ...Object.fromEntries((LINKED[name] ?? []).map((x) => [x, undefined])) }));`]
      : [`    setErrors((prev) => ({ ...prev, [name]: undefined }));`]),
    ...(isAuto(c) ? [`    schedule();`] : []),
    `  };`,
  ];
}

/** 입력을 멈추면 검색 */
const isAuto = (c: Ctx) => c.kind === 'search' && !!c.input.autoSearch && c.fields.length > 0;
/** 입력을 멈춘 뒤 기다리는 시간 (ms) */
const SEARCH_DELAY = 400;

/** 디바운스 훅 선언 */
const debounceDecl = (): string[] => [
  `/** 입력을 멈춘 뒤 검색까지 기다리는 시간 (ms) */`,
  `const SEARCH_DELAY = ${SEARCH_DELAY};`,
  '',
  `/** 디바운스 — schedule 을 부른 뒤 delay 동안 더 부르지 않으면 run 을 한 번 실행한다. cancel = 기다리던 실행 취소 */`,
  `function useDebounced(run: () => void, delay: number) {`,
  `  const latest = useRef(run);`,
  `  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);`,
  `  // 기다리는 동안 값이 바뀌어도 마지막 값으로 실행한다`,
  `  useEffect(() => {`,
  `    latest.current = run;`,
  `  });`,
  `  const cancel = useCallback(() => clearTimeout(timer.current), []);`,
  `  const schedule = useCallback(() => {`,
  `    clearTimeout(timer.current);`,
  `    timer.current = setTimeout(() => latest.current(), delay);`,
  `  }, [delay]);`,
  `  useEffect(() => cancel, [cancel]);`,
  `  return { schedule, cancel };`,
  `}`,
];

/**
 * 조건 넘기기(send) · 입력을 멈추면 실행 — 검증에 걸리는 동안은 기다린다 (오류는 "검색" 을 누를 때만 보인다).
 * L3+ 는 넘긴 조건이 화면 상태(URL · store)를 돌아 initial 로 들어온다. 그사이 더 친 글자를 덮지 않게 넘긴 조건을 적어 두고 거른다
 */
function autoLines(c: Ctx, values: string, save: string[]): string[] {
  const n = c.n;
  const L3 = c.level >= 3;
  const rhf = c.flavor === 'rhf';
  return [
    ...(L3
      ? [
          `  /** 넘겼지만 아직 initial 로 돌아오지 않은 조건 */`,
          `  const sent = useRef<string[]>([]);`,
          `  const lastKey = () => sent.current[sent.current.length - 1] ?? JSON.stringify(initial ?? null);`,
          `  const send = (data: ${n.data}, auto = false) => {`,
          `    const key = JSON.stringify(${n.toValues}(data));`,
          `    if (key !== lastKey()) sent.current.push(key);`,
          `    else if (auto) return; // 이미 찾은 조건`,
          ...save,
          `    onSearch(data);`,
          `  };`,
        ]
      : []),
    `  // 입력을 멈추면 검색 — 검증에 걸리는 동안은 기다린다 (오류는 "검색" 을 누를 때 보인다)`,
    `  const { schedule, cancel } = useDebounced(() => {`,
    `    const result = ${rhf ? `${n.schema}.safeParse(form.getValues())` : `${n.parse}(${values})`};`,
    `    if (result.${rhf ? 'success' : 'ok'}) ${L3 ? 'send(result.data, true)' : 'onSearch(result.data)'};`,
    `  }, SEARCH_DELAY);`,
  ];
}
/** 돌아온 조건 거르기 (L3+ 의 initial 맞추기 effect 맨 앞) */
const skipSent = [
  `    const at = sent.current.indexOf(JSON.stringify(initial ?? null));`,
  `    if (at >= 0) {`,
  `      sent.current.splice(0, at + 1); // 여기서 넘긴 조건이 돌아온 것 — 입력칸은 그대로`,
  `      return;`,
  `    }`,
];
const resetSent = (c: Ctx) => [`    cancel();`, ...(c.level >= 3 ? [`    if (lastKey() !== 'null') sent.current.push('null');`] : [])];

const hasFile = (c: Ctx) => c.fields.some((i) => i.isFile);
/** 파일 칸을 비운 값 (image: null, files: []) — 저장한 뒤 같은 파일을 다시 보내지 않게 */
const noFiles = (c: Ctx) => c.fields.filter((i) => i.isFile).map((i) => `${i.key}: ${i.defaultLit}`).join(', ');
/** 값 비교용 글자 식 — 파일은 JSON 에 담기지 않아 이름 · 크기로 */
const textOf = (c: Ctx, v: string) => (hasFile(c) ? `snapshot(${v})` : `JSON.stringify(${v})`);
const snapshotLines = (c: Ctx) =>
  c.level >= 4 && c.flavor === 'state' && c.kind === 'form' && hasFile(c)
    ? [`/** 바뀌었는지 비교할 글자 — 파일은 JSON 에 담기지 않아 이름 · 크기로 본다 */`, `const snapshot = (v: ${c.n.values}) => JSON.stringify(v, (_key, x: unknown) => (x instanceof File ? [x.name, x.size, x.lastModified] : x));`, '']
    : [];

const draftKey = (c: Ctx) => `${c.kind === 'search' ? 'last-search' : 'draft'}:${c.n.camel}`;

/** 비밀번호 칸의 마지막 이름 (user.password → password) */
const secretKeys = (c: Ctx) => [...new Set(c.fields.filter((i) => i.f.control === 'password').map((i) => i.path[i.path.length - 1]))];
/** 보관 키 — 경로 값이 있으면 항목마다 따로 (상품 1 에 쓰던 내용이 상품 2 에 나오지 않게) */
const keyName = (c: Ctx) => (c.ids.length ? 'storageKey' : 'STORAGE_KEY');
/** 보관할 글자 식 — 비밀번호 칸이 있으면 빼고 */
const savedText = (c: Ctx, v: string) => (secretKeys(c).length || hasFile(c) ? `toSaved(${v})` : `JSON.stringify(${v})`);

/** L5 — 저장해 둔 값 읽기 (없거나 깨졌으면 null) */
function loadLines(c: Ctx): string[] {
  return [
    `/** ${c.kind === 'search' ? '마지막 검색 조건' : '작성 중 값'}을 이 탭에 보관하는 키 (sessionStorage) */`,
    ...(c.ids.length ? [`const storageKeyOf = (ids: ${c.n.ids}) => \`${draftKey(c)}${c.ids.map((i) => `:\${ids.${i.key}}`).join('')}\`;`] : [`const STORAGE_KEY = ${q(draftKey(c))};`]),
    ...(secretKeys(c).length ? [`/** 비밀번호는 보관하지 않는다 */`, `const SECRET_KEYS = [${secretKeys(c).map(q).join(', ')}];`] : []),
    ...(hasFile(c) ? [`/** 파일은 글자로 보관할 수 없다 — 되살린 뒤 다시 고른다 */`, `const FILE_KEYS = [${c.fields.filter((i) => i.isFile).map((i) => q(i.key)).join(', ')}];`] : []),
    ...(secretKeys(c).length || hasFile(c) ? [`const toSaved = (v: unknown) => JSON.stringify(v, (key, x) => (${hasFile(c) ? 'FILE_KEYS.includes(key) ? undefined : ' : ''}${secretKeys(c).length ? `SECRET_KEYS.includes(key) ? '' : ` : ''}x));`] : []),
    '',
    `function loadSaved(${c.ids.length ? 'storageKey: string' : ''}): ${c.n.values} | null {`,
    `  if (typeof window === 'undefined') return null;`,
    `  try {`,
    `    const raw = window.sessionStorage.getItem(${keyName(c)});`,
    `    return raw ? { ...${c.n.defaults}, ...(JSON.parse(raw) as Partial<${c.n.values}>) } : null;`,
    `  } catch {`,
    `    return null;`,
    `  }`,
    `}`,
  ];
}

const leaveWarning = (dirty: string) => [
  `  // 저장하지 않고 나가려 하면 브라우저가 확인을 묻는다`,
  `  useEffect(() => {`,
  `    if (!${dirty}) return;`,
  `    const warn = (e: BeforeUnloadEvent) => e.preventDefault();`,
  `    window.addEventListener('beforeunload', warn);`,
  `    return () => window.removeEventListener('beforeunload', warn);`,
  `  }, [${dirty}]);`,
];

/** 변경 훅 호출 (L1 은 API 함수를 바로 부르는 useMutation) */
const mutationLine = (c: Ctx) =>
  c.level === 1 ? `  const mutation = useMutation({ mutationFn: (args: ${c.n.args}) => ${c.spec.fnName}(...args) });` : `  const mutation = ${c.spec.hookName}();`;

function formHook(c: Ctx): string[] {
  const n = c.n;
  const L4 = c.level >= 4;
  const L5 = c.level >= 5;
  const reset = c.input.resetAfterSubmit;
  const ids = c.ids.length > 0;
  // 수정 화면 — 조회한 지금 값(initial)으로 시작하고, 저장하면 비우지 않고 저장한 값을 새 기준으로
  const edit = takesInitial(c);
  // 응답을 넘긴다 (로그인 토큰 · 새로 만든 항목의 id 등). 응답이 없는 API 는 넘길 것이 없다
  const res = passesResult(c) ? 'result' : '';
  const done = res ? `(result: ${n.saved}) => void` : '() => void';
  const own = `{ ${edit ? `initial?: ${n.values}; ` : ''}onSuccess?: ${done} }`;
  const opts = ids ? `options: ${n.ids} & ${own}` : `options: ${own} = {}`;
  const more = ids ? ', options' : '';
  const keyLine = L5 && ids ? [`  const storageKey = storageKeyOf(options);`] : [];
  if (c.bare)
    return [
      `/** ${c.input.description || n.form} — 입력칸 없이 바로 보낸다 */`,
      `export function ${n.hook}(${opts}) {`,
      mutationLine(c),
      `  const submit = (e?: FormEvent) => {`,
      `    e?.preventDefault();`,
      `    if (mutation.isPending) return;`,
      `    mutation.mutate(${n.toArgs}(${ids ? 'options' : ''}), { onSuccess: (${res}) => options.onSuccess?.(${res}) });`,
      `  };`,
      '',
      `  return { submit, reset: mutation.reset, isPending: mutation.isPending, error: mutation.error };`,
      `}`,
    ];
  if (c.flavor === 'rhf') {
    return [
      `/** ${c.input.description || n.form} — 입력 폼 (react-hook-form + zod) */`,
      `export function ${n.hook}(${opts}) {`,
      `  const form = useForm({ resolver: zodResolver(${n.schema}), defaultValues: ${edit ? 'options.initial ?? ' : ''}${n.defaults} });`,
      mutationLine(c),
      ...keyLine,
      ...(L4 ? [`  const isDirty = form.formState.isDirty;`] : []),
      ...(L5
        ? [
            `  // 작성 중 값 복원 · 보관 (새로 고침 · 다른 화면에 다녀와도 이어서)`,
            `  useEffect(() => {`,
            `    const saved = loadSaved(${c.ids.length ? 'storageKey' : ''});`,
            `    if (saved) form.reset(saved, { keepDefaultValues: true });`,
            `    const sub = form.watch((v) => window.sessionStorage.setItem(${keyName(c)}, ${savedText(c, 'v')}));`,
            `    return () => sub.unsubscribe();`,
            `  }, [form${ids ? ', storageKey' : ''}]);`,
            ...leaveWarning('isDirty'),
          ]
        : []),
      '',
      `  const submit = form.handleSubmit((data) => {`,
      `    if (mutation.isPending${L4 ? ' || !isDirty' : ''}) return;`,
      ...(edit ? [`    const sent = structuredClone(form.getValues());`] : []),
      `    mutation.mutate(${n.toArgs}(data${more}), {`,
      `      onSuccess: (${res}) => {`,
      ...(edit
        ? [`        // 저장한 값이 새 기준 (그사이 더 고친 값은 그대로 둔다)`, ...(hasFile(c) ? [`        // 올린 파일은 비운다`, `        if (options.initial) form.reset({ ...form.getValues(), ${noFiles(c)} });`, `        if (options.initial) form.reset({ ...sent, ${noFiles(c)} }, { keepValues: true });`] : [`        if (options.initial) form.reset(sent, { keepValues: true });`]), ...(reset ? [`        else form.reset(${n.defaults});`] : [])]
        : reset
          ? [`        form.reset(${n.defaults});`]
          : []),
      ...(L5 ? [`        window.sessionStorage.removeItem(${keyName(c)});`] : []),
      `        options.onSuccess?.(${res});`,
      `      },`,
      ...(L4
        ? [
            `      // 서버 검증 오류(400)를 입력칸 오류로`,
            `      onError: async (error) => {`,
            `        const server = await read${n.base}ServerErrors(error);`,
            `        if (server) for (const [name, message] of Object.entries(server)) if (message) form.setError(name as ${n.field}, { type: 'server', message });`,
            `      },`,
          ]
        : []),
      `    });`,
      `  });`,
      '',
      `  return { form, submit, ${L4 ? 'isDirty, ' : ''}isPending: mutation.isPending, error: mutation.error };`,
      `}`,
    ];
  }
  return [
    `/** ${c.input.description || n.form} — 입력 폼 (직접 useState) */`,
    `export function ${n.hook}(${opts}) {`,
    ...(edit
      ? [`  /** 기준 값 — 조회한 값(initial), 저장하면 저장한 값 */`, `  const [base, setBase] = useState<${n.values}>(options.initial ?? ${n.defaults});`, `  const [values, setValues] = useState<${n.values}>(base);`]
      : [`  const [values, setValues] = useState<${n.values}>(${n.defaults});`]),
    `  const [errors, setErrors] = useState<${n.errors}>({});`,
    mutationLine(c),
    ...keyLine,
    ...(L4 ? [`  /** ${edit ? '기준 값' : '기본값'}에서 바뀌었는지 */`, `  const isDirty = ${textOf(c, 'values')} !== ${textOf(c, edit ? 'base' : n.defaults)};`] : []),
    ...(L5
      ? [
          `  // 작성 중 값 복원 (마운트 후 — 서버 렌더 값과 어긋나지 않게) · 보관`,
          `  useEffect(() => {`,
          `    const saved = loadSaved(${c.ids.length ? 'storageKey' : ''});`,
          `    if (saved) setValues(saved);`,
          `  }, [${ids ? 'storageKey' : ''}]);`,
          `  useEffect(() => {`,
          `    if (isDirty) window.sessionStorage.setItem(${keyName(c)}, ${savedText(c, 'values')});`,
          `    else window.sessionStorage.removeItem(${keyName(c)});`,
          `  }, [values, isDirty${ids ? ', storageKey' : ''}]);`,
          ...leaveWarning('isDirty'),
        ]
      : []),
    '',
    ...setFieldLines(c),
    '',
    `  const reset = () => {`,
    `    setValues(${edit ? 'base' : n.defaults});`,
    `    setErrors({});`,
    `  };`,
    '',
    `  const submit = (e?: FormEvent) => {`,
    `    e?.preventDefault();`,
    `    if (mutation.isPending${L4 ? ' || !isDirty' : ''}) return;`,
    `    const result = ${n.parse}(values);`,
    `    if (!result.ok) {`,
    `      setErrors(result.errors);`,
    `      return;`,
    `    }`,
    `    setErrors({});`,
    `    mutation.mutate(${n.toArgs}(result.data${more}), {`,
    `      onSuccess: (${res}) => {`,
    ...(edit ? [...(hasFile(c) ? [`        if (options.initial) {`, `          // 저장한 값이 새 기준 — 올린 파일은 비운다`, `          setBase({ ...values, ${noFiles(c)} });`, `          setValues((prev) => ({ ...prev, ${noFiles(c)} }));`, `        }`] : [`        if (options.initial) setBase(values); // 저장한 값이 새 기준`]), ...(reset ? [`        else reset();`] : [])] : reset ? [`        reset();`] : []),
    ...(L5 ? [`        window.sessionStorage.removeItem(${keyName(c)});`] : []),
    `        options.onSuccess?.(${res});`,
    `      },`,
    ...(L4
      ? [
          `      // 서버 검증 오류(400)를 입력칸 오류로`,
          `      onError: async (error) => {`,
          `        const server = await read${n.base}ServerErrors(error);`,
          `        if (server) setErrors(server);`,
          `      },`,
        ]
      : []),
    `    });`,
    `  };`,
    '',
    `  return { values, errors, setField, submit, reset, ${L4 ? 'isDirty, ' : ''}isPending: mutation.isPending, error: mutation.error };`,
    `}`,
  ];
}

function searchHook(c: Ctx): string[] {
  const n = c.n;
  const L5 = c.level >= 5;
  const auto = isAuto(c);
  const save = L5 ? [`    window.sessionStorage.setItem(STORAGE_KEY, ${savedText(c, c.flavor === 'rhf' ? 'form.getValues()' : 'values')});`] : [];
  const props = `{ initial, onSearch, onReset }: { initial?: ${n.values} | null; onSearch: (data: ${n.data}) => void; onReset?: () => void }`;
  if (c.flavor === 'rhf') {
    return [
      `/** ${c.input.description || n.form} — 검색 조건 폼 (react-hook-form + zod). 검증을 통과한 조건을 onSearch 로 넘긴다 */`,
      `export function ${n.hook}(${props}) {`,
      `  const form = useForm({ resolver: zodResolver(${n.schema}), defaultValues: initial ?? ${n.defaults} });`,
      ...(auto ? autoLines(c, '', save) : []),
      ...(c.level >= 3
        ? [
            `  // 바깥(URL · 화면 상태)의 조건이 바뀌면 입력칸도 맞춘다 (뒤로 가기 등)${L5 ? ' — 없으면 마지막 검색 조건' : ''}`,
            `  useEffect(() => {`,
            ...(auto ? skipSent : []),
            `    const next = initial${L5 ? ' ?? loadSaved()' : ''};`,
            `    if (next) form.reset(next);`,
            `  }, [form, initial]);`,
          ]
        : []),
      ...(auto
        ? [
            `  useEffect(() => {`,
            `    // 사용자가 고칠 때만 (reset 으로 채울 때는 type 이 없다)`,
            `    const sub = form.watch((_values, { type }) => {`,
            `      if (type === 'change') schedule();`,
            `    });`,
            `    return () => sub.unsubscribe();`,
            `  }, [form, schedule]);`,
          ]
        : []),
      '',
      `  const submit = form.handleSubmit((data) => {`,
      ...(auto ? [`    cancel();`] : []),
      ...(auto && c.level >= 3 ? [`    send(data);`] : [...save, `    onSearch(data);`]),
      `  });`,
      `  const reset = () => {`,
      ...(auto ? resetSent(c) : []),
      `    form.reset(${n.defaults});`,
      ...(L5 ? [`    window.sessionStorage.removeItem(STORAGE_KEY);`] : []),
      `    onReset?.();`,
      `  };`,
      '',
      `  return { form, submit, reset };`,
      `}`,
    ];
  }
  return [
    `/** ${c.input.description || n.form} — 검색 조건 폼 (직접 useState). 검증을 통과한 조건을 onSearch 로 넘긴다 */`,
    `export function ${n.hook}(${props}) {`,
    `  const [values, setValues] = useState<${n.values}>(initial ?? ${n.defaults});`,
    `  const [errors, setErrors] = useState<${n.errors}>({});`,
    ...(auto ? autoLines(c, 'values', save) : []),
    ...(c.level >= 3
      ? [
          `  // 바깥(URL · 화면 상태)의 조건이 바뀌면 입력칸도 맞춘다 (뒤로 가기 등)${L5 ? ' — 없으면 마지막 검색 조건 (마운트 후)' : ''}`,
          `  useEffect(() => {`,
          ...(auto ? skipSent : []),
          `    const next = initial${L5 ? ' ?? loadSaved()' : ''};`,
          `    if (next) setValues(next);`,
          `  }, [initial]);`,
        ]
      : []),
    '',
    ...setFieldLines(c),
    '',
    `  const submit = (e?: FormEvent) => {`,
    `    e?.preventDefault();`,
    ...(auto ? [`    cancel();`] : []),
    `    const result = ${n.parse}(values);`,
    `    if (!result.ok) {`,
    `      setErrors(result.errors);`,
    `      return;`,
    `    }`,
    `    setErrors({});`,
    ...(auto && c.level >= 3 ? [`    send(result.data);`] : [...save, `    onSearch(result.data);`]),
    `  };`,
    `  const reset = () => {`,
    ...(auto ? resetSent(c) : []),
    `    setValues(${n.defaults});`,
    `    setErrors({});`,
    ...(L5 ? [`    window.sessionStorage.removeItem(STORAGE_KEY);`] : []),
    `    onReset?.();`,
    `  };`,
    '',
    `  return { values, errors, setField, submit, reset };`,
    `}`,
  ];
}

/** 기준 칸 → 조건이 걸린 칸 (직접 useState) */
const linkedLines = (c: Ctx): string[] => {
  const map = [...linkedFields(c.fields)];
  if (!map.length || c.flavor !== 'state') return [];
  return ['/** 이 칸이 바뀌면 조건이 달라지는 칸 */', `const LINKED: Partial<Record<${c.n.field}, ${c.n.field}[]>> = {`, ...map.map(([k, xs]) => `  ${propKey(k)}: [${xs.map(q).join(', ')}],`), '};', ''];
};

/** 변경 API 의 응답 타입 — 폼 훅의 onSuccess 가 받는다 */
const resultType = (c: Ctx): string[] =>
  passesResult(c)
    ? [`/** ${c.input.description || c.n.form} 의 응답 — onSuccess 로 받는다 */`, `export type ${c.n.saved} = ${c.level === 1 ? `Awaited<ReturnType<typeof ${c.spec.fnName}>>` : `Exclude<ReturnType<typeof ${c.spec.hookName}>['data'], undefined>`};`, '']
    : [];

/** 훅 본문 (import 제외) */
export function hookBody(c: Ctx): string[] {
  return [...resultType(c), ...(c.level >= 5 && !c.bare ? [...loadLines(c), ''] : []), ...snapshotLines(c), ...linkedLines(c), ...(isAuto(c) ? [...debounceDecl(), ''] : []), ...(c.kind === 'search' ? searchHook(c) : formHook(c))];
}

/** 훅이 쓰는 react · 라이브러리 import (같은 파일의 모델 · 1단계 import 는 generate 에서) */
export function hookLibImports(c: Ctx): { react: string[]; reactTypes: string[]; lines: string[] } {
  const react = new Set<string>();
  const reactTypes = new Set<string>();
  if (c.flavor === 'state') {
    react.add('useState');
    reactTypes.add('FormEvent');
  }
  if (c.level >= 5 || (c.kind === 'search' && c.level >= 3)) react.add('useEffect');
  if (isAuto(c)) react.add('useCallback').add('useEffect').add('useRef');
  if (c.bare) return { react: [], reactTypes: ['FormEvent'], lines: c.level === 1 ? ["import { useMutation } from '@tanstack/react-query';"] : [] };
  const lines: string[] = [];
  if (c.flavor === 'rhf') lines.push("import { zodResolver } from '@hookform/resolvers/zod';", "import { useForm } from 'react-hook-form';");
  if (c.level === 1 && c.kind === 'form') lines.push("import { useMutation } from '@tanstack/react-query';");
  return { react: [...react], reactTypes: [...reactTypes], lines };
}

/** 훅이 모델에서 가져오는 이름 */
export function hookModelNames(c: Ctx): { values: string[]; types: string[] } {
  const n = c.n;
  const ids = c.ids.length ? [n.ids] : [];
  if (c.bare) return { values: [n.toArgs], types: ids };
  const values = [n.defaults, c.flavor === 'rhf' ? n.schema : n.parse, ...(isAuto(c) && c.level >= 3 ? [n.toValues] : []), ...(c.kind === 'form' ? [n.toArgs] : []), ...(c.level >= 4 && c.kind === 'form' ? [`read${n.base}ServerErrors`] : [])];
  const types = [
    ...(c.flavor === 'state' || c.level >= 5 ? [n.values] : []),
    ...(c.flavor === 'state' ? [n.errors, n.field] : c.level >= 4 && c.kind === 'form' ? [n.field] : []),
    ...(c.kind === 'search' ? [n.data, ...(c.flavor === 'rhf' && c.level < 5 ? [n.values] : [])] : []),
    ...(c.level === 1 && c.kind === 'form' ? [n.args] : []),
    ...(takesInitial(c) ? [n.values] : []),
    ...ids,
  ];
  return { values, types: [...new Set(types)] };
}
