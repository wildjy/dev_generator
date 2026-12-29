/** useQuery 쪽 코드 (레벨별 조회 훅 · queryKeys · queryOptions) */
import { argsFor, enabledArgs, factoryKeyRef, KEY_FACTORY_PACKAGE, keyArray, keyElems, keyRef, keyTypeOf, namesOf, positionalArgs, sigOf, type Spec, usesRoot } from '@/entities/api';
import { jsdoc } from '../codeUtil';
import { apiCall, componentName, enabledExpr, keepLines, lines, optionLines, propsSig } from './helpers';
import { infiniteHook23, infiniteHook45, infiniteKey3, infiniteKey45, infiniteOption45 } from './infinite';

/**
 * hierarchical 키의 범위 항목 — all · lists() · details().
 * root: 루트 요소 식 (L3 는 'product' 글자, L4+ 는 ...productKeysRoot)
 */
function scopeEntries(specs: Spec[], root: string, allExpr: string): string[] {
  if (!specs.some((s) => s.keyStyle === 'hierarchical')) return [];
  const scopes = [...new Set(specs.filter((s) => s.keyStyle === 'hierarchical').map((s) => s.keyScope))].sort();
  return [
    `  all: ${allExpr},`,
    ...scopes.map((sc) => `  ${sc}s: () => [${root}, '${sc}'] as const, // ${sc === 'list' ? '목록 조회 전체' : '상세 조회 전체'}`),
  ];
}

const isFactory = (s: Spec) => s.keyStyle === 'factory';

/** createQueryKeys 로 만든 키 모음 — 실제 키는 [도메인, 항목, 값…] 순서 */
function keyFactory(specs: Spec[]): string {
  const f = specs[0];
  return [
    `/** queryKey 모음 — 키는 여기서만 만든다. 도메인 전체 무효화: ${f.keysObj}._def (패키지: ${KEY_FACTORY_PACKAGE}) */`,
    `export const ${f.keysObj} = createQueryKeys('${f.domain}', {`,
    ...specs.map((s) => {
      const args = s.level >= 4 ? argsFor(s) : positionalArgs(s);
      return `  ${s.keyName}: ${args.length ? `(${sigOf(args)}) => [${keyElems(s).join(', ')}]` : 'null'},`;
    }),
    '});',
  ].join('\n');
}

export function query1(s: Spec): string {
  const args = positionalArgs(s);
  return [
    '// 예시 컴포넌트 — 실제로는 사용하는 컴포넌트 안으로 useQuery 부분만 옮겨 쓰세요.',
    `export function ${componentName(s)}(${propsSig(args)}) {`,
    '  const { data, isLoading, isError } = useQuery({',
    `    queryKey: ${keyArray(s)},`,
    `    queryFn: () => ${apiCall(s, namesOf(args))},`,
    ...lines('    ', optionLines(s, true)),
    '  });',
    '',
    '  if (isLoading) return <div>불러오는 중...</div>;',
    '  if (isError) return <div>오류가 발생했습니다.</div>;',
    '  return <pre>{JSON.stringify(data, null, 2)}</pre>;',
    '}',
  ].join('\n');
}

export function query2(s: Spec): string {
  const args = positionalArgs(s, enabledArgs(s));
  const en = enabledExpr(s, true);
  return [
    jsdoc([s.desc || null]).trimEnd(),
    `export const ${s.hookName} = (${sigOf(args)}) => {`,
    '  return useQuery({',
    `    queryKey: ${keyArray(s)},`,
    `    queryFn: () => ${apiCall(s, namesOf(positionalArgs(s)))},`,
    ...(en ? [`    enabled: ${en}, // 필수 값이 있을 때만 요청`] : []),
    ...lines('    ', [...optionLines(s, true), ...keepLines(s, positionalArgs(s).length > 0)]),
    '  });',
    '};',
    ...(s.infinite ? ['', infiniteHook23(s)] : []),
  ]
    .filter((l, i) => l !== '' || i > 0)
    .join('\n');
}

/** L3 항목: queryKeys / queryOptions 객체의 한 줄(묶음) + 훅 */
export function parts3(s: Spec) {
  const pArgs = positionalArgs(s);
  const hookArgs = positionalArgs(s, enabledArgs(s));
  const en = enabledExpr(s, false);
  const enHook = s.enabledBy ? enabledExpr(s, true) : '';
  const names = namesOf(pArgs);
  const inf = s.infinite ? infiniteKey3(s) : undefined;
  return {
    key: isFactory(s) ? '' : [`  ${s.fnName}: (${sigOf(pArgs)}) => ${keyArray(s)} as const,`, ...(inf ? [inf.entry] : [])].join('\n'),
    option: [
      `  ${s.fnName}: (${sigOf(pArgs)}) => ({`,
      `    queryKey: ${isFactory(s) ? factoryKeyRef(s, names) : `queryKeys.${s.fnName}(${names})`},`,
      `    queryFn: () => ${apiCall(s, names)},`,
      ...(en ? [`    enabled: ${en}, // 필수 값이 있을 때만 실행`] : []),
      ...lines('    ', [...optionLines(s, true), ...keepLines(s, pArgs.length > 0)]),
      '  }),',
    ].join('\n'),
    hook: [
      s.desc ? `// ${s.desc}` : '',
      `export const ${s.hookName} = (${sigOf(hookArgs)}) => {`,
      '  return useQuery({',
      `    ...queryOptions.${s.fnName}(${names}),`,
      ...(enHook ? [`    enabled: ${enHook}, // ${s.enabledBy} ${s.enabledByType === 'boolean' ? '참일' : '있을'} 때만 실행`] : []),
      '  });',
      '};',
      ...(inf ? ['', infiniteHook23(s, inf.call)] : []),
    ]
      .filter((l, i) => l !== '' || i > 0)
      .join('\n'),
  };
}

export function query3(specs: Spec[]): string {
  const ps = specs.map(parts3);
  const made = specs.filter(isFactory);
  const plain = made.length < specs.length;
  return [
    `// ※ 기존 파일에 추가할 때는 ${[...(made.length ? [made[0].keysObj] : []), ...(plain ? ['queryKeys'] : []), 'queryOptions'].join(' / ')} 객체에 항목만 추가하세요.`,
    ...(made.length ? [keyFactory(made)] : []),
    ...(plain ? [['const queryKeys = {', ...scopeEntries(specs, `'${specs[0].domain}'`, `['${specs[0].domain}'] as const`), ...ps.flatMap((p) => p.key || []), '};'].join('\n')] : []),
    ['const queryOptions = {', ...ps.map((p) => p.option), '};'].join('\n'),
    ...ps.map((p) => p.hook),
    'export default queryOptions;',
  ].join('\n\n');
}

/** 직접 만든 오류 타입 — queryOptions 가 기본 Error 로 추론하지 않게 제네릭을 적는다 (DefaultError 는 Register 를 따르므로 필요 없음) */
const customError = (s: Spec) => s.errorType !== 'Error' && s.errorType !== 'DefaultError';

/** L4/L5 공통: key factory + queryOptions (같은 도메인의 API 가 쌓이면 항목이 추가된다) */
export function keysAndOptions(specs: Spec[]): string {
  const made = specs.filter(isFactory);
  const plain = specs.filter((s) => !isFactory(s));
  const f = specs[0];
  const root = `${plain[0]?.keysObj}Root`;
  const hasDomain = specs.some(usesRoot);
  const keyEntries = plain.map((s) => {
    const spread = usesRoot(s) ? `...${root}` : undefined;
    const line = `  ${s.fnName}: (${sigOf(argsFor(s))}) => ${keyArray(s, undefined, spread)} as const,`;
    return s.infinite ? `${line}\n${infiniteKey45(s, spread)}` : line;
  });
  const optEntries = specs.map((s) => {
    const names = namesOf(argsFor(s));
    const opt = [...optionLines(s, true), ...keepLines(s, !!s.paramsArgType)];
    return [
      `  ${s.fnName}: (${sigOf(argsFor(s))}) =>`,
      customError(s) ? `    queryOptions<${s.respExpr}, ${s.errorType}, ${s.respExpr}, ${keyTypeOf(s)}>({` : '    queryOptions({',
      `      queryKey: ${keyRef(s, names)},`,
      `      queryFn: ({ signal }) => ${s.apiObj}.${s.fnName}(${[names, 'signal'].filter(Boolean).join(', ')}),`,
      ...lines('      ', opt),
      '    }),',
      ...(s.infinite ? [infiniteOption45(s)] : []),
    ].join('\n');
  });

  return [
    ...(made.length ? [keyFactory(made)] : []),
    ...(plain.length ? [[
      hasDomain ? `const ${root} = ['${f.domain}'] as const;\n` : '',
      jsdoc(['queryKey 팩토리 — 키는 반드시 여기서만 만든다 (무효화/프리페치 시 재사용)']).trimEnd(),
      `export const ${plain[0].keysObj} = {`,
      ...(hasDomain ? (specs.some((s) => s.keyStyle === 'hierarchical') ? scopeEntries(specs, `...${root}`, root) : [`  all: ${root},`]) : []),
      ...keyEntries,
      '};',
    ]
      .filter(Boolean)
      .join('\n')] : []),
    [
      jsdoc(['queryOptions 모음 — useQuery / useSuspenseQuery / prefetchQuery / getQueryData 에서 공통 사용']).trimEnd(),
      `export const ${f.queriesObj} = {`,
      ...optEntries,
      '};',
    ].join('\n'),
  ].join('\n\n');
}

export function queryHook45(s: Spec): string {
  const args = argsFor(s, enabledArgs(s));
  const qArgs = namesOf(argsFor(s));
  const en = enabledExpr(s, true);
  const keyType = keyTypeOf(s);
  const optType = `Omit<UseQueryOptions<${s.respExpr}, ${s.errorType}, TData, ${keyType}>, 'queryKey' | 'queryFn'>`;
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

export function query4(specs: Spec[]): string {
  return [keysAndOptions(specs), ...specs.flatMap((s) => [queryHook45(s), ...(s.infinite ? [infiniteHook45(s)] : [])])].join('\n\n');
}

export function query5(specs: Spec[]): string {
  return [keysAndOptions(specs), ...specs.flatMap((s) => [query5Extras(s), ...(s.infinite ? [infiniteHook45(s)] : [])])].join('\n\n');
}

/** L5: 훅 + Suspense · prefetch · invalidate 헬퍼 */
export function query5Extras(s: Spec): string {
  const args = argsFor(s);
  const sig = sigOf(args);
  const names = namesOf(args);
  const base = s.hookName.replace(/^use/, '');
  const prefixKey =
    s.keyStyle === 'factory' ? `${s.keysObj}.${s.keyName}._def`
    : s.keyStyle === 'domainPrefix' ? `[...${s.keysObj}.all, '${s.fnName}']`
    : s.keyStyle === 'hierarchical' ? `[...${s.keysObj}.${s.keyScope}s(), '${s.fnName}']`
    : `['${s.fnName}']`;
  const invalidateKey = s.paramsArgType
    ? `params ? ${keyRef(s, 'params')} : ${prefixKey}`
    : keyRef(s, '');
  return [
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
