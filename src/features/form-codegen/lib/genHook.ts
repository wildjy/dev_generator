/** 폼 훅 — 입력칸 값 · 오류 · 제출. 입력 폼은 1단계 변경 훅으로 보내고, 검색 폼은 검증한 조건을 onSearch 로 넘긴다 */
import { tree } from './fields';
import type { Ctx } from './ctx';

const q = (s: string) => `'${s}'`;

/** 직접 useState 의 setField (중첩 입력칸이 있으면 점으로 나눠 넣는다) */
function setFieldLines(c: Ctx): string[] {
  const nested = tree(c.fields).some((n) => n.children);
  const body = nested
    ? [
        `    setValues((prev) => {`,
        `      const [head, sub] = name.split('.') as [keyof ${c.n.values}, string | undefined];`,
        `      if (sub === undefined) return { ...prev, [head]: value } as ${c.n.values};`,
        `      return { ...prev, [head]: { ...(prev[head] as object), [sub]: value } } as ${c.n.values};`,
        `    });`,
      ]
    : [`    setValues((prev) => ({ ...prev, [name]: value }) as ${c.n.values});`];
  return [
    `  /** 입력칸 하나 바꾸기 — 그 칸의 오류는 지운다 */`,
    `  const setField = (name: ${c.n.field}, value: string | boolean | string[]) => {`,
    ...body,
    `    setErrors((prev) => ({ ...prev, [name]: undefined }));`,
    `  };`,
  ];
}

const draftKey = (c: Ctx) => `${c.kind === 'search' ? 'last-search' : 'draft'}:${c.n.camel}`;

/** L5 — 저장해 둔 값 읽기 (없거나 깨졌으면 null) */
function loadLines(c: Ctx): string[] {
  return [
    `/** ${c.kind === 'search' ? '마지막 검색 조건' : '작성 중 값'}을 이 탭에 보관하는 키 (sessionStorage) */`,
    `const STORAGE_KEY = ${q(draftKey(c))};`,
    '',
    `function loadSaved(): ${c.n.values} | null {`,
    `  if (typeof window === 'undefined') return null;`,
    `  try {`,
    `    const raw = window.sessionStorage.getItem(STORAGE_KEY);`,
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
  const opts = `options: { onSuccess?: () => void } = {}`;
  if (c.flavor === 'rhf') {
    return [
      `/** ${c.input.description || n.form} — 입력 폼 (react-hook-form + zod) */`,
      `export function ${n.hook}(${opts}) {`,
      `  const form = useForm({ resolver: zodResolver(${n.schema}), defaultValues: ${n.defaults} });`,
      mutationLine(c),
      ...(L4 ? [`  const isDirty = form.formState.isDirty;`] : []),
      ...(L5
        ? [
            `  // 작성 중 값 복원 · 보관 (새로 고침 · 다른 화면에 다녀와도 이어서)`,
            `  useEffect(() => {`,
            `    const saved = loadSaved();`,
            `    if (saved) form.reset(saved, { keepDefaultValues: true });`,
            `    const sub = form.watch((v) => window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(v)));`,
            `    return () => sub.unsubscribe();`,
            `  }, [form]);`,
            ...leaveWarning('isDirty'),
          ]
        : []),
      '',
      `  const submit = form.handleSubmit((data) => {`,
      `    if (mutation.isPending${L4 ? ' || !isDirty' : ''}) return;`,
      `    mutation.mutate(${n.toArgs}(data), {`,
      `      onSuccess: () => {`,
      ...(reset ? [`        form.reset(${n.defaults});`] : []),
      ...(L5 ? [`        window.sessionStorage.removeItem(STORAGE_KEY);`] : []),
      `        options.onSuccess?.();`,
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
    `  const [values, setValues] = useState<${n.values}>(${n.defaults});`,
    `  const [errors, setErrors] = useState<${n.errors}>({});`,
    mutationLine(c),
    ...(L4 ? [`  /** 기본값에서 바뀌었는지 */`, `  const isDirty = JSON.stringify(values) !== JSON.stringify(${n.defaults});`] : []),
    ...(L5
      ? [
          `  // 작성 중 값 복원 (마운트 후 — 서버 렌더 값과 어긋나지 않게) · 보관`,
          `  useEffect(() => {`,
          `    const saved = loadSaved();`,
          `    if (saved) setValues(saved);`,
          `  }, []);`,
          `  useEffect(() => {`,
          `    if (isDirty) window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(values));`,
          `    else window.sessionStorage.removeItem(STORAGE_KEY);`,
          `  }, [values, isDirty]);`,
          ...leaveWarning('isDirty'),
        ]
      : []),
    '',
    ...setFieldLines(c),
    '',
    `  const reset = () => {`,
    `    setValues(${n.defaults});`,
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
    `    mutation.mutate(${n.toArgs}(result.data), {`,
    `      onSuccess: () => {`,
    ...(reset ? [`        reset();`] : []),
    ...(L5 ? [`        window.sessionStorage.removeItem(STORAGE_KEY);`] : []),
    `        options.onSuccess?.();`,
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
  const props = `{ initial, onSearch, onReset }: { initial?: ${n.values} | null; onSearch: (data: ${n.data}) => void; onReset?: () => void }`;
  if (c.flavor === 'rhf') {
    return [
      `/** ${c.input.description || n.form} — 검색 조건 폼 (react-hook-form + zod). 검증을 통과한 조건을 onSearch 로 넘긴다 */`,
      `export function ${n.hook}(${props}) {`,
      `  const form = useForm({ resolver: zodResolver(${n.schema}), defaultValues: initial ?? ${n.defaults} });`,
      ...(c.level >= 3
        ? [
            `  // 바깥(URL · 화면 상태)의 조건이 바뀌면 입력칸도 맞춘다 (뒤로 가기 등)${L5 ? ' — 없으면 마지막 검색 조건' : ''}`,
            `  useEffect(() => {`,
            `    const next = initial${L5 ? ' ?? loadSaved()' : ''};`,
            `    if (next) form.reset(next);`,
            `  }, [form, initial]);`,
          ]
        : []),
      '',
      `  const submit = form.handleSubmit((data) => {`,
      ...(L5 ? [`    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(form.getValues()));`] : []),
      `    onSearch(data);`,
      `  });`,
      `  const reset = () => {`,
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
    ...(c.level >= 3
      ? [
          `  // 바깥(URL · 화면 상태)의 조건이 바뀌면 입력칸도 맞춘다 (뒤로 가기 등)${L5 ? ' — 없으면 마지막 검색 조건 (마운트 후)' : ''}`,
          `  useEffect(() => {`,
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
    `    const result = ${n.parse}(values);`,
    `    if (!result.ok) {`,
    `      setErrors(result.errors);`,
    `      return;`,
    `    }`,
    `    setErrors({});`,
    ...(L5 ? [`    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(values));`] : []),
    `    onSearch(result.data);`,
    `  };`,
    `  const reset = () => {`,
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

/** 훅 본문 (import 제외) */
export function hookBody(c: Ctx): string[] {
  return [...(c.level >= 5 ? [...loadLines(c), ''] : []), ...(c.kind === 'search' ? searchHook(c) : formHook(c))];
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
  const lines: string[] = [];
  if (c.flavor === 'rhf') lines.push("import { zodResolver } from '@hookform/resolvers/zod';", "import { useForm } from 'react-hook-form';");
  if (c.level === 1 && c.kind === 'form') lines.push("import { useMutation } from '@tanstack/react-query';");
  return { react: [...react], reactTypes: [...reactTypes], lines };
}

/** 훅이 모델에서 가져오는 이름 */
export function hookModelNames(c: Ctx): { values: string[]; types: string[] } {
  const n = c.n;
  const values = [n.defaults, c.flavor === 'rhf' ? n.schema : n.parse, ...(c.kind === 'form' ? [n.toArgs] : []), ...(c.level >= 4 && c.kind === 'form' ? [`read${n.base}ServerErrors`] : [])];
  const types = [
    ...(c.flavor === 'state' || c.level >= 5 ? [n.values] : []),
    ...(c.flavor === 'state' ? [n.errors, n.field] : c.level >= 4 && c.kind === 'form' ? [n.field] : []),
    ...(c.kind === 'search' ? [n.data, ...(c.flavor === 'rhf' && c.level < 5 ? [n.values] : [])] : []),
    ...(c.level === 1 && c.kind === 'form' ? [n.args] : []),
  ];
  return { values, types: [...new Set(types)] };
}
