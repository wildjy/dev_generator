import { importLine, joinBlocks, jsdoc } from './codeUtil';
import { pascalCase } from './naming';
import type { Arg, Spec } from './spec';
import { argsFor, namesOf, positionalArgs, requiredPrimRows, sigOf } from './spec';

/* ───────────────────────────── 공통 헬퍼 ───────────────────────────── */

const apiCall = (s: Spec, args: string) => (s.level <= 2 ? `${s.fnName}(${args})` : `${s.apiObj}.${s.fnName}(${args})`);

const apiImport = (s: Spec) =>
  s.level <= 2
    ? `import { ${s.fnName} } from '${s.settings.apiImportPath}';`
    : `import { ${s.apiObj} } from '${s.settings.apiImportPath}';`;

const enabledByArg = (s: Spec): Arg[] => (s.enabledBy ? [{ name: s.enabledBy, type: 'string', optional: false }] : []);

/** queryKey 요소 (함수명 뒤에 붙는 부분) */
function keyElems(s: Spec): string[] {
  if (s.level >= 4) return s.paramsArgType ? ['params'] : [];
  return positionalArgs(s).map((a) => a.name);
}

/** queryKey 배열 리터럴 */
function keyArray(s: Spec, elems = keyElems(s), rootSpread?: string): string {
  const fn = `'${s.fnName}'`;
  let parts: string[];
  switch (s.keyStyle) {
    case 'domainPrefix':
      parts = [rootSpread ?? `'${s.domain}'`, fn, ...elems];
      break;
    case 'paramsObject':
      parts = elems.length ? [fn, s.level >= 4 ? elems[0] : `{ ${elems.join(', ')} }`] : [fn];
      break;
    case 'static':
      parts = [fn];
      break;
    default:
      parts = [fn, ...elems];
  }
  return `[${parts.join(', ')}]`;
}

/** enabled 조건식 */
function enabledExpr(s: Spec, withEnabledBy: boolean): string {
  const prefix = s.level >= 4 ? 'params.' : '';
  const parts = requiredPrimRows(s).map((r) => (r.type === 'number' ? `${prefix}${r.name} != null` : `!!${prefix}${r.name}`));
  if (withEnabledBy && s.enabledBy) parts.push(`!!${s.enabledBy}`);
  return parts.join(' && ');
}

const STALE_COMMENTS: Record<string, string> = {
  '0': '항상 stale → 매번 최신 데이터 요청',
  '1000 * 60': '1분 동안 fresh',
  '1000 * 60 * 5': '5분 동안 fresh',
  '1000 * 60 * 10': '10분 동안 fresh',
  '1000 * 60 * 60': '1시간 동안 fresh',
  '1000 * 60 * 60 * 12': '12시간 동안 fresh',
  '1000 * 60 * 60 * 24': '24시간 동안 fresh (잘 안 바뀌는 값)',
  Infinity: '한 번 받으면 다시 요청하지 않음',
};

/** staleTime / refetchOnWindowFocus 옵션 줄 */
function optionLines(s: Spec, withComments: boolean): string[] {
  const out: string[] = [];
  if (s.staleTime) {
    const c = withComments && STALE_COMMENTS[s.staleTime] ? ` // ${STALE_COMMENTS[s.staleTime]}` : '';
    out.push(`staleTime: ${s.staleTime},${c}`);
  }
  if (s.refetchOnWindowFocus !== 'default') {
    const c = withComments ? ' // 다른 탭에서 돌아왔을 때 다시 요청할지 여부' : '';
    out.push(`refetchOnWindowFocus: ${s.refetchOnWindowFocus},${c}`);
  }
  return out;
}

const componentName = (s: Spec) => `${pascalCase(s.hookName.replace(/^use/, '').replace(/Mutation$/, ''))}Example`;

const propsSig = (args: Arg[]) =>
  args.length ? `{ ${namesOf(args)} }: { ${args.map((a) => `${a.name}${a.optional ? '?' : ''}: ${a.type}`).join('; ')} }` : '';

const lines = (pad: string, ls: string[]) => ls.map((l) => pad + l);

/* ───────────────────────────── useQuery ───────────────────────────── */

function query1(s: Spec): string {
  const args = positionalArgs(s);
  return [
    '// 예시 컴포넌트 — 실제로는 사용하는 컴포넌트 안으로 useQuery 부분만 옮겨 쓰세요.',
    `export function ${componentName(s)}(${propsSig(args)}) {`,
    '  const { data, isLoading, isError } = useQuery({',
    `    queryKey: ${keyArray(s)},`,
    `    queryFn: () => ${apiCall(s, namesOf(args))},`,
    '  });',
    '',
    '  if (isLoading) return <div>불러오는 중...</div>;',
    '  if (isError) return <div>오류가 발생했습니다.</div>;',
    '  return <pre>{JSON.stringify(data, null, 2)}</pre>;',
    '}',
  ].join('\n');
}

function query2(s: Spec): string {
  const args = positionalArgs(s, enabledByArg(s));
  const en = enabledExpr(s, true);
  return [
    jsdoc([s.desc || null]).trimEnd(),
    `export const ${s.hookName} = (${sigOf(args)}) => {`,
    '  return useQuery({',
    `    queryKey: ${keyArray(s)},`,
    `    queryFn: () => ${apiCall(s, namesOf(positionalArgs(s)))},`,
    ...(en ? [`    enabled: ${en}, // 필수 값이 있을 때만 요청`] : []),
    ...lines('    ', optionLines(s, true)),
    '  });',
    '};',
  ]
    .filter(Boolean)
    .join('\n');
}

function query3(s: Spec): string {
  const pArgs = positionalArgs(s);
  const hookArgs = positionalArgs(s, enabledByArg(s));
  const en = enabledExpr(s, false);
  const enHook = s.enabledBy ? enabledExpr(s, true) : '';
  const names = namesOf(pArgs);
  return [
    '// ※ 기존 파일에 추가할 때는 queryKeys / queryOptions 객체에 항목만 추가하세요.',
    [
      'const queryKeys = {',
      `  ${s.fnName}: (${sigOf(pArgs)}) => ${keyArray(s)} as const,`,
      '};',
    ].join('\n'),
    [
      'const queryOptions = {',
      `  ${s.fnName}: (${sigOf(pArgs)}) => ({`,
      `    queryKey: queryKeys.${s.fnName}(${names}),`,
      `    queryFn: () => ${apiCall(s, names)},`,
      ...(en ? [`    enabled: ${en}, // 필수 값이 있을 때만 실행`] : []),
      ...lines('    ', optionLines(s, true)),
      '  }),',
      '};',
    ].join('\n'),
    [
      s.desc ? `// ${s.desc}` : '',
      `export const ${s.hookName} = (${sigOf(hookArgs)}) => {`,
      '  return useQuery({',
      `    ...queryOptions.${s.fnName}(${names}),`,
      ...(enHook ? [`    enabled: ${enHook}, // ${s.enabledBy} 있을 때만 실행`] : []),
      '  });',
      '};',
    ]
      .filter(Boolean)
      .join('\n'),
    'export default queryOptions;',
  ].join('\n\n');
}

/** L4/L5 공통: key factory + queryOptions */
function keysAndOptions(s: Spec): string {
  const args = argsFor(s);
  const sig = sigOf(args);
  const names = namesOf(args);
  const root = `${s.keysObj}Root`;
  const isDomain = s.keyStyle === 'domainPrefix';
  const opt = [...optionLines(s, true)];
  if (s.level >= 5 && s.paramsArgType) opt.push('placeholderData: keepPreviousData, // 파라미터가 바뀌는 동안 이전 데이터 유지 (깜빡임 방지)');

  return [
    [
      isDomain ? `const ${root} = ['${s.domain}'] as const;\n` : '',
      jsdoc(['queryKey 팩토리 — 키는 반드시 여기서만 만든다 (무효화/프리페치 시 재사용)']).trimEnd(),
      `export const ${s.keysObj} = {`,
      isDomain ? `  all: ${root},` : '',
      `  ${s.fnName}: (${sig}) => ${keyArray(s, undefined, isDomain ? `...${root}` : undefined)} as const,`,
      '};',
    ]
      .filter(Boolean)
      .join('\n'),
    [
      jsdoc(['queryOptions 모음 — useQuery / useSuspenseQuery / prefetchQuery / getQueryData 에서 공통 사용']).trimEnd(),
      `export const ${s.queriesObj} = {`,
      `  ${s.fnName}: (${sig}) =>`,
      '    queryOptions({',
      `      queryKey: ${s.keysObj}.${s.fnName}(${names}),`,
      `      queryFn: ({ signal }) => ${s.apiObj}.${s.fnName}(${[names, 'signal'].filter(Boolean).join(', ')}),`,
      ...lines('      ', opt),
      '    }),',
      '};',
    ].join('\n'),
  ].join('\n\n');
}

function queryHook45(s: Spec): string {
  const args = argsFor(s, enabledByArg(s));
  const qArgs = namesOf(argsFor(s));
  const en = enabledExpr(s, true);
  const keyType = `ReturnType<typeof ${s.keysObj}.${s.fnName}>`;
  const optType = `Omit<UseQueryOptions<${s.respExpr}, Error, TData, ${keyType}>, 'queryKey' | 'queryFn'>`;
  return [
    jsdoc([
      s.desc || null,
      'select 로 필요한 형태만 골라 쓸 수 있다: useX(params, { select: (d) => d.length })',
    ]).trimEnd(),
    `export const ${s.hookName} = <TData = ${s.respExpr}>(`,
    ...args.map((a) => `  ${a.name}${a.optional ? '?' : ''}: ${a.type},`),
    `  options?: ${optType},`,
    ') =>',
    '  useQuery({',
    `    ...${s.queriesObj}.${s.fnName}(${qArgs}),`,
    '    ...options,',
    '    select: options?.select, // select 제네릭(TData) 을 살리기 위해 명시',
    ...(en ? [`    enabled: ${en} && (options?.enabled ?? true),`] : []),
    '  });',
  ]
    .filter(Boolean)
    .join('\n');
}

function query4(s: Spec): string {
  return [keysAndOptions(s), queryHook45(s)].join('\n\n');
}

function query5(s: Spec): string {
  const args = argsFor(s);
  const sig = sigOf(args);
  const names = namesOf(args);
  const base = s.hookName.replace(/^use/, '');
  const prefixKey =
    s.keyStyle === 'domainPrefix' ? `[...${s.keysObj}.all, '${s.fnName}']` : `['${s.fnName}']`;
  const invalidateKey = s.paramsArgType
    ? `params ? ${s.keysObj}.${s.fnName}(params) : ${prefixKey}`
    : `${s.keysObj}.${s.fnName}()`;
  return [
    keysAndOptions(s),
    queryHook45(s),
    [
      jsdoc(['Suspense 버전 — <Suspense> 경계 안에서 사용. data 가 항상 정의되어 있다.']).trimEnd(),
      `export const ${s.hookName}Suspense = (${sig}) =>`,
      `  useSuspenseQuery(${s.queriesObj}.${s.fnName}(${names}));`,
    ].join('\n'),
    [
      jsdoc(['페이지 진입 전 미리 불러오기 (라우트 로더, 서버 컴포넌트, 마우스 hover 등)']).trimEnd(),
      `export const prefetch${base} = (queryClient: QueryClient${sig ? `, ${sig}` : ''}) =>`,
      `  queryClient.prefetchQuery(${s.queriesObj}.${s.fnName}(${names}));`,
    ].join('\n'),
    [
      jsdoc(['캐시 무효화 — 파라미터 없이 호출하면 이 API 의 모든 캐시를 무효화']).trimEnd(),
      `export const invalidate${base} = (queryClient: QueryClient${s.paramsArgType ? `, params?: ${s.paramsArgType}` : ''}) =>`,
      `  queryClient.invalidateQueries({ queryKey: ${invalidateKey} });`,
    ].join('\n'),
  ].join('\n\n');
}

/* ───────────────────────────── useMutation ───────────────────────────── */

interface MutVars {
  type: string;
  fnExpr: string;
  /** 직접 전달 가능한 함수 참조 (L3 관례: mutationFn: commonApi.save) */
  direct?: string;
}

function mutationVars(s: Spec): MutVars {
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

const invalidateKeyLit = (s: Spec, k: string) => (s.keyStyle === 'domainPrefix' ? `['${s.domain}', '${k}']` : `['${k}']`);

function mutation1(s: Spec): string {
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

function mutation2(s: Spec): string {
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

function mutation3(s: Spec): string {
  const v = mutationVars(s);
  const R = s.respExpr;
  const optType = `options?: {\n  onSuccess?: (data: ${R}) => void;\n  onError?: (error: Error) => void;\n}`;
  const fn = v.direct ?? v.fnExpr;
  if (!s.invalidate.length) {
    return [
      s.desc ? `// ${s.desc}` : '',
      `export const ${s.hookName} = (${optType}) =>`,
      `  useMutation<${R}, Error, ${v.type}>({`,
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
    `  return useMutation<${R}, Error, ${v.type}>({`,
    `    mutationFn: ${fn},`,
    '    ...options,',
    '    onSuccess: (data) => {',
    '      // 변경된 데이터를 보여주는 조회 캐시 무효화 → 자동 재요청',
    ...s.invalidate.map((k) => `      queryClient.invalidateQueries({ queryKey: ${invalidateKeyLit(s, k)} });`),
    '      options?.onSuccess?.(data);',
    '    },',
    '  });',
    '};',
  ]
    .filter(Boolean)
    .join('\n');
}

function mutation45(s: Spec): string {
  const v = mutationVars(s);
  const R = s.respExpr;
  const L5 = s.level >= 5;
  const keys = s.invalidate.length
    ? s.invalidate.map((k) => invalidateKeyLit(s, k))
    : s.keyStyle === 'domainPrefix'
      ? [`['${s.domain}']`]
      : [];
  const hook = L5 ? 'onSettled' : 'onSuccess';
  const invalidateBlock = keys.length
    ? [
        `    ${hook}: async (...args) => {`,
        L5
          ? '      // 성공/실패와 관계없이 서버 상태와 다시 맞춘다'
          : '      // 변경된 데이터를 보여주는 조회 캐시 무효화 → 자동 재요청',
        '      await Promise.all([',
        ...keys.map((k) => `        queryClient.invalidateQueries({ queryKey: ${k} }),`),
        '      ]);',
        `      await options?.${hook}?.(...args);`,
        '    },',
      ]
    : [`    // TODO: 성공 후 갱신할 조회가 있으면 ${hook} 에서 queryClient.invalidateQueries 호출`];

  return [
    jsdoc([
      s.desc || null,
      L5 ? `진행 중 여부를 다른 컴포넌트에서: useIsMutating({ mutationKey: ['${s.domain}', '${s.fnName}'] })` : null,
      L5 ? `@example const { mutate, isPending } = ${s.hookName}({ onSuccess: () => toast('저장됨') });` : null,
    ]).trimEnd(),
    `export const ${s.hookName} = (`,
    `  options?: Omit<UseMutationOptions<${R}, Error, ${v.type}>, 'mutationFn'${L5 ? " | 'mutationKey'" : ''}>,`,
    ') => {',
    ...(keys.length ? ['  const queryClient = useQueryClient();'] : []),
    '  return useMutation({',
    ...(L5 ? [`    mutationKey: ['${s.domain}', '${s.fnName}'],`] : []),
    `    mutationFn: ${v.fnExpr},`,
    '    ...options,',
    ...invalidateBlock,
    '  });',
    '};',
  ]
    .filter(Boolean)
    .join('\n');
}

/* ───────────────────────────── 조립 ───────────────────────────── */

export function genQuery(s: Spec, typeNames: string[]): { code: string; tsx: boolean } {
  let body: string;
  const rq = new Set<string>();
  const rqTypes = new Set<string>();

  if (!s.isMutation) {
    body = [query1, query2, query3, query4, query5][s.level - 1](s);
    rq.add('useQuery');
    if (s.level >= 4) {
      rq.add('queryOptions');
      rqTypes.add('UseQueryOptions');
    }
    if (s.level >= 5) {
      rq.add('useSuspenseQuery');
      rqTypes.add('QueryClient');
      if (body.includes('keepPreviousData')) rq.add('keepPreviousData');
    }
  } else {
    body = [mutation1, mutation2, mutation3, mutation45, mutation45][s.level - 1](s);
    rq.add('useMutation');
    if (body.includes('useQueryClient()')) rq.add('useQueryClient');
    if (s.level >= 4) rqTypes.add('UseMutationOptions');
  }

  const rqImport = `import { ${[...[...rq].sort(), ...[...rqTypes].sort().map((t) => `type ${t}`)].join(', ')} } from '@tanstack/react-query';`;
  const imports = [rqImport, apiImport(s), importLine(body, typeNames, s.typesImport, true)].filter(Boolean);
  return { code: joinBlocks(imports.join('\n'), body), tsx: s.level === 1 };
}
