/** useMutation 쪽 코드 (레벨별 변경 훅 · mutationOptions · 캐시 무효화 · 캐시 직접 갱신) */
import { access, keyRef, namesOf, positionalArgs, prefixKeyLit, type Shape, type Spec } from '@/entities/api';
import { jsdoc } from '../codeUtil';
import { apiCall, componentName } from './helpers';

export interface MutVars {
  type: string;
  fnExpr: string;
  /** 직접 전달 가능한 함수 참조 (L3 관례: mutationFn: commonApi.save) */
  direct?: string;
}

export function mutationVars(s: Spec): MutVars {
  if (s.level >= 4) {
    if (!s.paramsArgType) return { type: 'void', fnExpr: `() => ${apiCall(s, '')}` };
    return { type: s.paramsArgType, fnExpr: `(params: ${s.paramsArgType}) => ${apiCall(s, 'params')}`, direct: `${s.apiObj}.${s.fnName}` };
  }
  const args = positionalArgs(s);
  if (!args.length) return { type: 'void', fnExpr: `() => ${apiCall(s, '')}` };
  if (args.length === 1) {
    const a = args[0];
    const t = a.optional ? `${a.type} | undefined` : a.type;
    return {
      type: t,
      fnExpr: `(${a.name}: ${t}) => ${apiCall(s, a.name)}`,
      direct: s.level >= 3 ? `${s.apiObj}.${s.fnName}` : undefined,
    };
  }
  const t = `{ ${args.map((a) => `${a.name}${a.optional ? '?' : ''}: ${a.type}`).join('; ')} }`;
  return { type: t, fnExpr: `({ ${namesOf(args)} }: ${t}) => ${apiCall(s, namesOf(args))}` };
}

/** 함께 쌓인 조회 API (무효화 키를 그 API 의 queryKey 방식에 맞추기 위해) */
let stackQueries: Spec[] = [];
/** 이번 파일이 가져와야 할 다른 파일의 key factory (도메인 → keysObj) */
let keyImports = new Map<string, string>();

/** 무효화할 키들 — 같은 키는 한 번만 */
const invalidateKeysOf = (s: Spec) => [...new Set(s.invalidate.map((k) => invalidateKeyLit(s, k)))];

/** 무효화 줄 옆 안내 — 함께 쌓지 않은 조회라 도메인 전체로 넓힌 경우 (createQueryKeys 방식) */
const wideNote = (s: Spec, key: string): string => {
  if (s.keyStyle !== 'factory' || key !== `['${s.domain}']`) return '';
  const missing = s.invalidate.filter((k) => !stackQueries.some((q) => q.fnName === k));
  return missing.length ? ` // ${missing.join(' · ')}: 함께 쌓지 않아 ${s.domain} 전체를 새로 고침 — 다른 도메인이면 그 조회도 쌓고 다시 출력` : '';
};

/** 조회 함수명만 보고 hierarchical 범위를 짐작 (함께 쌓이지 않은 대상) */
const guessScope = (fn: string) => (/(s|List|Search|search)$/.test(fn) || /^search/.test(fn) ? 'list' : 'detail');

export const invalidateKeyLit = (s: Spec, k: string) => {
  const target = stackQueries.find((q) => q.fnName === k);
  if (target) return prefixKeyLit(target);
  // 함께 쌓이지 않은 조회는 항목 이름을 알 수 없어 도메인 전체를 새로 고친다
  if (s.keyStyle === 'factory') return `['${s.domain}']`;
  if (s.keyStyle === 'domainPrefix') return `['${s.domain}', '${k}']`;
  if (s.keyStyle === 'hierarchical') return `['${s.domain}', '${guessScope(k)}', '${k}']`;
  return `['${k}']`;
};

// ── 캐시 직접 갱신 (L4+) ───────────────────────────────────────────────

/** 변경 요청 값(params)에 들어 있는 필드 이름 */
function varFields(s: Spec): string[] {
  const out = [...s.pathParams, ...s.queryParams].map((r) => r.name);
  if (s.bodyMode === 'rows') out.push(...s.bodyRows.map((r) => r.name));
  else if (s.bodyMode === 'exampleFields' && s.bodyModel?.root.kind === 'object') out.push(...s.bodyModel.root.fields.map((f) => f.key));
  else if (s.bodyMode === 'exampleWhole') out.push('body');
  return out;
}

export interface CachePlan {
  target: Spec;
  /** 대상 조회의 queryKey 식 (변수 이름 params 기준) */
  keyExpr: string;
  /** setData: 응답 전체가 아니라 이 필드로 캐시를 채운다 (예: 로그인 응답의 member → 내 정보) */
  field?: string;
}

/** 값 모양만 (이름 · 예시 · 설명 · 제약 제외) — 두 응답이 같은 모양인지 비교 */
const shapeKey = (s: Shape): string => {
  switch (s.kind) {
    case 'prim':
      return s.t;
    case 'array':
      return `${shapeKey(s.item)}[]`;
    case 'object':
      return `{${[...s.fields].sort((a, b) => a.key.localeCompare(b.key)).map((f) => `${f.key}${f.optional ? '?' : ''}:${shapeKey(f.shape)}`).join(',')}}`;
    case 'union':
      return s.options.map(shapeKey).sort().join('|');
    case 'record':
      return `Record<${shapeKey(s.value)}>`;
    default:
      return s.kind;
  }
};

/**
 * 캐시 직접 갱신을 만들 수 있는지. 만들 수 없으면 이유(문자열).
 * 대상 조회가 함께 쌓여 있어야 하고, 대상 키에 필요한 값이 변경 요청 값 안에 있어야 한다.
 */
export function cachePlan(s: Spec, queries: Spec[]): CachePlan | string {
  const t = queries.find((q) => q.fnName === s.cacheTarget);
  if (!t) return `캐시 직접 갱신 대상 ${s.cacheTarget} 이(가) 함께 쌓여 있지 않습니다 — 그 조회 API 도 쌓으세요 (순서는 상관없음, 쌓인 API 목록 아래 "불러오기").`;
  if (t.infinite && !t.paramsArgType) return `${t.fnName} 은(는) 파라미터가 없어 키를 만들 수 없습니다.`;
  if (t.bodyMode !== 'none') return `${t.fnName} 은(는) body 로 조회하는 API 라 키를 맞출 수 없습니다.`;
  let keyExpr = keyRef(t, '');
  if (t.paramsArgType) {
    const have = new Set(varFields(s));
    // 이름을 바꾼 경로 파라미터(categoryCode → currentCategoryCode)는 원래 이름으로도 찾는다 — 본문의 같은 이름(새 값)보다 경로 값(바꾸기 전 데이터를 가리킴)을 먼저
    const from = (n: string) => s.pathRenamed?.[n] ?? n;
    for (const n of Object.keys(s.pathRenamed ?? {})) have.add(n);
    const need = [...t.pathParams, ...t.queryParams];
    const missing = need.filter((r) => r.required && !have.has(r.name)).map((r) => r.name);
    if (missing.length) return `${t.fnName} 의 키에 필요한 ${missing.join(', ')} 이(가) ${s.fnName} 의 요청 값에 없습니다.`;
    keyExpr = keyRef(t, `{ ${need.filter((r) => have.has(r.name)).map((r) => `${r.name}: params.${from(r.name)}`).join(', ')} }`);
  }
  let field: string | undefined;
  if (s.cacheMode === 'setData' && s.respExpr !== t.respExpr) {
    // 응답 전체가 아니면 — 응답 안의 (꼭 있는) 필드 중 대상 응답과 같은 모양 (예: 로그인 응답 { accessToken, member } 의 member = 내 정보)
    const want = t.respModel ? shapeKey(t.respModel.root) : '';
    const root = s.respModel?.root;
    const hit = want && want.startsWith('{') && root?.kind === 'object' ? root.fields.filter((f) => !f.optional && shapeKey(f.shape) === want) : [];
    if (hit.length !== 1)
      return `응답 타입(${s.respExpr})이 ${t.fnName} 의 응답 타입(${t.respExpr})과 모양이 달라 응답으로 ${t.fnName} 캐시를 덮어쓸 수 없습니다${hit.length > 1 ? ` (같은 모양 필드가 여럿: ${hit.map((x) => x.key).join(', ')})` : ` (응답 안에도 ${t.respExpr} 와 같은 모양의 필드가 없음)`}. "응답으로 캐시 채우기"는 이 API 가 ${t.fnName} 과 같은 데이터를 돌려줄 때 씁니다 — 다르면 (6) 옵션의 캐시 직접 갱신을 "낙관적 업데이트"(보낸 값을 합침)로 바꾸거나 끄고, 무효화 대상에 ${t.fnName} 을 넣어 다시 요청하게 하세요.`;
    field = hit[0].key;
  }
  if (s.cacheMode === 'optimistic' && s.multipart) return `${s.fnName} 은(는) 파일을 보내는 API 라 낙관적으로 합칠 수 없습니다 (파일 주소는 서버가 저장한 뒤에 정해짐) — 무효화를 쓰세요.`;
  if (s.cacheMode === 'optimistic' && t.respModel?.root.kind !== 'object')
    return `${t.fnName} 의 응답이 객체가 아니라 요청 값을 합칠 수 없습니다 (낙관적 업데이트는 상세 · 단건 조회에 씁니다).`;
  if (!t.paramsArgType && s.cacheMode === 'optimistic' && !s.paramsArgType) return `${s.fnName} 은(는) 요청 값이 없어 낙관적으로 바꿀 내용이 없습니다.`;
  return { target: t, keyExpr, field };
}

// ── 레벨별 훅 ─────────────────────────────────────────────────────────

export function mutation1(s: Spec): string {
  const v = mutationVars(s);
  const hasVars = v.type !== 'void';
  return [
    '// 예시 컴포넌트 — 실제로는 사용하는 컴포넌트 안으로 useMutation 부분만 옮겨 쓰세요.',
    `export function ${componentName(s)}(${hasVars ? `{ variables }: { variables: ${v.type} }` : ''}) {`,
    '  const { mutate, isPending } = useMutation({',
    `    mutationFn: ${v.fnExpr},`,
    "    onSuccess: () => alert('완료되었습니다.'),",
    '  });',
    '',
    '  return (',
    `    <button type="button" disabled={isPending} onClick={() => mutate(${hasVars ? 'variables' : ''})}>`,
    "      {isPending ? '처리 중...' : '저장'}",
    '    </button>',
    '  );',
    '}',
  ].join('\n');
}

export function mutation2(s: Spec): string {
  const v = mutationVars(s);
  return [
    jsdoc([s.desc || null]).trimEnd(),
    `export const ${s.hookName} = () =>`,
    '  useMutation({',
    `    mutationFn: ${v.fnExpr},`,
    '  });',
  ]
    .filter(Boolean)
    .join('\n');
}

export function mutation3(s: Spec): string {
  const v = mutationVars(s);
  const R = s.respExpr;
  const E = s.errorType;
  const optType = `options?: {\n  onSuccess?: (data: ${R}) => void;\n  onError?: (error: ${E}) => void;\n}`;
  const fn = v.direct ?? v.fnExpr;
  if (!s.invalidate.length) {
    return [
      s.desc ? `// ${s.desc}` : '',
      `export const ${s.hookName} = (${optType}) =>`,
      `  useMutation<${R}, ${E}, ${v.type}>({`,
      `    mutationFn: ${fn},`,
      '    ...options,',
      '  });',
    ]
      .filter(Boolean)
      .join('\n');
  }
  return [
    s.desc ? `// ${s.desc}` : '',
    `export const ${s.hookName} = (${optType}) => {`,
    '  const queryClient = useQueryClient();',
    `  return useMutation<${R}, ${E}, ${v.type}>({`,
    `    mutationFn: ${fn},`,
    '    ...options,',
    '    onSuccess: (data) => {',
    '      // 변경된 데이터를 보여주는 조회 캐시 무효화 → 자동 재요청',
    ...invalidateKeysOf(s).map((k) => `      queryClient.invalidateQueries({ queryKey: ${k} });${wideNote(s, k)}`),
    '      options?.onSuccess?.(data);',
    '    },',
    '  });',
    '};',
  ]
    .filter(Boolean)
    .join('\n');
}

/** L4/L5: 변경 정의 모음 (mutationOptions) — 같은 도메인의 변경 API 가 쌓이면 항목이 추가된다 */
export function mutationsObject(specs: Spec[]): string {
  const f = specs[0];
  const entries = specs.map((s) => {
    const v = mutationVars(s);
    return [
      `  ${s.fnName}: () =>`,
      `    mutationOptions<${s.respExpr}, ${s.errorType}, ${v.type}>({`,
      `      mutationKey: ['${s.domain}', '${s.fnName}'],`,
      `      mutationFn: ${v.fnExpr},`,
      '    }),',
    ].join('\n');
  });
  return [
    jsdoc([
      '변경 정의 모음 — 훅 · useMutationState · useIsMutating · queryClient.setMutationDefaults 에서 공통 사용',
      `진행 중인지 다른 컴포넌트에서: useIsMutating({ mutationKey: ['${f.domain}'] })`,
    ]).trimEnd(),
    `export const ${f.domain}Mutations = {`,
    ...entries,
    '};',
  ].join('\n');
}

export function mutation45(s: Spec): string {
  const v = mutationVars(s);
  const R = s.respExpr;
  const L5 = s.level >= 5;
  const plan = s.cacheMode ? cachePlan(s, stackQueries) : undefined;
  const ok = plan && typeof plan !== 'string' ? plan : undefined;
  if (ok && ok.target.domain !== s.domain) keyImports.set(ok.target.domain, ok.target.keysObj);
  if (ok && ok.target.domain === s.domain) keyImports.set(s.domain, ok.target.keysObj);
  const optimistic = ok && s.cacheMode === 'optimistic';
  const setData = ok && s.cacheMode === 'setData';

  const keys = s.invalidate.length
    ? invalidateKeysOf(s)
    : s.keyStyle === 'domainPrefix' || s.keyStyle === 'hierarchical'
      ? [`['${s.domain}']`]
      : [];
  // 낙관적 업데이트는 끝난 뒤 대상 캐시를 서버 값과 다시 맞춘다
  if (optimistic && !keys.includes(prefixKeyLit(ok.target)) && !keys.includes(`['${ok.target.domain}']`)) keys.push(prefixKeyLit(ok.target));
  const settle = L5 || optimistic;
  const hook = settle ? 'onSettled' : 'onSuccess';
  const needClient = keys.length > 0 || !!ok;

  const body: string[] = [];
  if (plan && typeof plan === 'string') body.push(`    // TODO: 캐시 직접 갱신을 만들지 못했습니다 — ${plan}`);
  if (optimistic) {
    body.push(
      '    onMutate: async (params, context) => {',
      `      const key = ${ok.keyExpr};`,
      '      // 진행 중인 조회가 끝나면서 낙관적 값을 덮어쓰지 않게 멈춘다',
      '      await queryClient.cancelQueries({ queryKey: key });',
      '      const previous = queryClient.getQueryData(key);',
      '      // 서버 응답 전에 화면부터 바꾼다 (보낸 값으로 캐시를 덮어씀)',
      '      queryClient.setQueryData(key, (old) => (old ? { ...old, ...params } : old));',
      '      await options?.onMutate?.(params, context);',
      '      return { previous };',
      '    },',
      '    onError: async (...args) => {',
      `      const [, ${ok.keyExpr.includes('params.') ? 'params' : ''}, onMutateResult] = args;`,
      '      // 실패하면 바꾸기 전 값으로 되돌린다',
      `      if (onMutateResult?.previous !== undefined) queryClient.setQueryData(${ok.keyExpr}, onMutateResult.previous);`,
      '      await options?.onError?.(...args);',
      '    },',
    );
  }
  if (setData) {
    body.push(
      '    onSuccess: async (...args) => {',
      `      const [data${ok.keyExpr.includes('params.') ? ', params' : ''}] = args;`,
      ok.field
        ? `      // 응답의 ${ok.field} 로 ${ok.target.fnName} 캐시를 바로 채운다 — 다시 요청하지 않아도 화면이 바뀐다`
        : `      // 응답으로 ${ok.target.fnName} 캐시를 바로 바꾼다 — 다시 요청하지 않아도 화면이 바뀐다`,
      `      queryClient.setQueryData(${ok.keyExpr}, ${ok.field ? access('data', ok.field) : 'data'});`,
      ...(!settle && keys.length
        ? ['      await Promise.all([', ...keys.map((k) => `        queryClient.invalidateQueries({ queryKey: ${k} }),${wideNote(s, k)}`), '      ]);']
        : []),
      '      await options?.onSuccess?.(...args);',
      '    },',
    );
  }
  if (keys.length && !(setData && !settle)) {
    body.push(
      `    ${hook}: async (...args) => {`,
      settle ? '      // 성공/실패와 관계없이 서버 상태와 다시 맞춘다' : '      // 변경된 데이터를 보여주는 조회 캐시 무효화 → 자동 재요청',
      '      await Promise.all([',
      ...keys.map((k) => `        queryClient.invalidateQueries({ queryKey: ${k} }),${wideNote(s, k)}`),
      '      ]);',
      `      await options?.${hook}?.(...args);`,
      '    },',
    );
  } else if (!keys.length && !ok) body.push(`    // TODO: 성공 후 갱신할 조회가 있으면 ${hook} 에서 queryClient.invalidateQueries 호출`);

  return [
    jsdoc([
      s.desc || null,
      optimistic ? `낙관적 업데이트: 요청과 동시에 ${ok.target.fnName} 캐시를 바꾸고, 실패하면 되돌린다` : null,
      setData ? `성공하면 응답${ok.field ? `의 ${ok.field}` : ''}으로 ${ok.target.fnName} 캐시를 바로 바꾼다 (setQueryData)` : null,
      L5 ? `@example const { mutate, isPending } = ${s.hookName}({ onSuccess: () => toast('저장됨') });` : null,
    ]).trimEnd(),
    `export const ${s.hookName} = (`,
    `  options?: Omit<UseMutationOptions<${R}, ${s.errorType}, ${v.type}>, 'mutationFn' | 'mutationKey'>,`,
    ') => {',
    ...(needClient ? ['  const queryClient = useQueryClient();'] : []),
    '  return useMutation({',
    `    ...${s.domain}Mutations.${s.fnName}(),`,
    '    ...options,',
    ...body,
    '  });',
    '};',
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * 변경 훅들을 만든다. allQueries = 함께 쌓인 조회 API (무효화 키 방식 · 캐시 직접 갱신 대상을 맞추는 데 사용)
 * keyImports: 캐시 직접 갱신에서 쓰는 key factory (도메인 → keysObj) — 파일 맨 위 import 용
 */
export function generateMutations(specs: Spec[], level: number, allQueries: Spec[]): { code: string; keyImports: Map<string, string> } {
  stackQueries = allQueries;
  keyImports = new Map();
  try {
    const code =
      level >= 4
        ? [mutationsObject(specs), ...specs.map(mutation45)].join('\n\n')
        : specs.map((m) => [mutation1, mutation2, mutation3][level - 1](m)).join('\n\n');
    return { code, keyImports };
  } finally {
    stackQueries = [];
  }
}
