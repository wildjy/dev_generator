/**
 * 무한 스크롤 훅 (useInfiniteQuery · infiniteQueryOptions) — 조회 API 에 "무한 스크롤"을 켜면 일반 훅과 함께 만든다.
 *   L2   : 훅 안에 queryKey 를 바로 적는다
 *   L3   : queryKeys 객체에 xxxInfinite 키 + 훅
 *   L4/5 : key factory · queryOptions 객체에 xxxInfinite 항목 (infiniteQueryOptions) + 훅, L5 는 prefetch 도
 */
import { type Arg, enabledArgs, infiniteHook, keyArray, namesOf, positionalArgs, sigOf, type Spec } from '@/entities/api';
import { jsdoc } from '../codeUtil';
import { apiCall, enabledExpr, keepLines, lines, optionLines } from './helpers';

const NEXT_ARGS = ['lastPage', 'allPages', 'lastPageParam'];

/** getNextPageParam 함수 — 식에서 쓰는 인자까지만 받고, 앞쪽에서 안 쓰는 인자는 _ 를 붙인다 */
export function nextFn(next: string): string {
  const used = NEXT_ARGS.map((n) => new RegExp(`\\b${n}\\b`).test(next));
  const last = used.lastIndexOf(true);
  if (last < 0) return `() => ${next}`;
  return `(${NEXT_ARGS.slice(0, last + 1).map((n, i) => (used[i] ? n : `_${n}`)).join(', ')}) => ${next}`;
}

export { infiniteHook };
export const infiniteName = (s: Spec) => `${s.fnName}Infinite`;
const pageName = (s: Spec) => s.infinite!.param.name;

/** L2/L3: 페이지 파라미터를 뺀 위치 인자 */
const restPositional = (s: Spec, extra: Arg[] = []) => positionalArgs(s, extra).filter((a) => a.name !== pageName(s));
/** L2/L3: API 함수 호출 인자 (페이지 자리에 pageParam) */
const callPositional = (s: Spec) => positionalArgs(s).map((a) => (a.name === pageName(s) ? s.infinite!.pageArg : a.name)).join(', ');

/** L4+: 훅 인자 타입 (페이지 파라미터를 뺀 Params). 페이지 파라미터뿐이면 '' */
export const infiniteParamsType = (s: Spec) =>
  s.pathParams.length + s.queryParams.length > 1 ? `Omit<${s.paramsArgType}, '${pageName(s)}'>` : '';

const doc = (s: Spec, usage: string) =>
  jsdoc([
    `${s.desc ? `${s.desc} — ` : ''}무한 스크롤 (다음 페이지: ${s.infinite!.how})`,
    `화면: const { data, fetchNextPage, hasNextPage, isFetchingNextPage } = ${usage};`,
    '      data?.pages 에 페이지별 응답이 차례로 쌓인다 → data?.pages.flatMap((page) => …)',
  ]).trimEnd();

/** L2 · L3 훅 (L3 은 queryKeys 객체의 키를 쓴다) */
export function infiniteHook23(s: Spec, keyExpr?: string): string {
  const inf = s.infinite!;
  const hookArgs = restPositional(s, enabledArgs(s));
  const rest = restPositional(s);
  const en = enabledExpr(s, true, pageName(s));
  return [
    doc(s, `${infiniteHook(s)}(${namesOf(hookArgs)})`),
    `export const ${infiniteHook(s)} = (${sigOf(hookArgs)}) => {`,
    '  return useInfiniteQuery({',
    `    queryKey: ${keyExpr ?? keyArray(s, rest.map((a) => a.name), undefined, ["'infinite'"])},`,
    `    queryFn: ({ pageParam }) => ${apiCall(s, callPositional(s))},`,
    `    initialPageParam: ${inf.initial},`,
    `    getNextPageParam: ${nextFn(inf.next)},`,
    ...(en ? [`    enabled: ${en}, // 필수 값이 있을 때만 요청`] : []),
    ...lines('    ', [...optionLines(s, true), ...keepLines(s, rest.length > 0, false)]),
    '  });',
    '};',
  ].join('\n');
}

/**
 * createQueryKeys 방식의 무한 스크롤 키 — 일반 조회 항목의 키 뒤에 'infinite' 를 붙인다.
 * 따로 항목을 만들지 않아 그 조회를 무효화하면 무한 스크롤도 함께 새로 고쳐진다.
 */
const factoryInfinite = (s: Spec, elems: string[]) => `[...${s.keysObj}.${s.keyName}${positionalArgs(s).length ? '._def' : '.queryKey'}, ${["'infinite'", ...elems].join(', ')}]`;

/** L3: queryKeys 객체의 한 줄 */
export function infiniteKey3(s: Spec): { entry: string; call: string } {
  const rest = restPositional(s);
  if (s.keyStyle === 'factory') return { entry: '', call: factoryInfinite(s, rest.map((a) => a.name)) };
  return {
    entry: `  ${infiniteName(s)}: (${sigOf(rest)}) => ${keyArray(s, rest.map((a) => a.name), undefined, ["'infinite'"])} as const,`,
    call: `queryKeys.${infiniteName(s)}(${namesOf(rest)})`,
  };
}

/** L4/L5: key factory 의 한 줄 */
export function infiniteKey45(s: Spec, rootSpread?: string): string {
  const t = infiniteParamsType(s);
  return `  ${infiniteName(s)}: (${t ? `params: ${t}` : ''}) => ${keyArray(s, t ? ['params'] : [], rootSpread, ["'infinite'"])} as const,`;
}

/** L4/L5: queryOptions 객체의 한 항목 (infiniteQueryOptions) */
export function infiniteOption45(s: Spec): string {
  const inf = s.infinite!;
  const t = infiniteParamsType(s);
  const arg = `{ ${t ? '...params, ' : ''}${pageName(s)}: ${inf.pageArg} }`;
  return [
    `  ${infiniteName(s)}: (${t ? `params: ${t}` : ''}) =>`,
    '    infiniteQueryOptions({',
    `      queryKey: ${s.keyStyle === 'factory' ? factoryInfinite(s, t ? ['params'] : []) : `${s.keysObj}.${infiniteName(s)}(${t ? 'params' : ''})`},`,
    `      queryFn: ({ pageParam, signal }) => ${s.apiObj}.${s.fnName}(${arg}, signal),`,
    `      initialPageParam: ${inf.initial},`,
    `      getNextPageParam: ${nextFn(inf.next)},`,
    ...lines('      ', [...optionLines(s, true), ...keepLines(s, !!t, false)]),
    '    }),',
  ].join('\n');
}

/** L4/L5: 훅 (+ L5 prefetch) */
export function infiniteHook45(s: Spec): string {
  const t = infiniteParamsType(s);
  const extra = enabledArgs(s);
  const args = [...(t ? [{ name: 'params', type: t, optional: false }] : []), ...extra];
  const en = enabledExpr(s, true, pageName(s));
  const opts = `${s.queriesObj}.${infiniteName(s)}(${t ? 'params' : ''})`;
  const out = [
    [
      doc(s, `${infiniteHook(s)}(${namesOf(args)})`),
      `export const ${infiniteHook(s)} = (${sigOf(args)}) =>`,
      en ? ['  useInfiniteQuery({', `    ...${opts},`, `    enabled: ${en},`, '  });'].join('\n') : `  useInfiniteQuery(${opts});`,
    ].join('\n'),
  ];
  if (s.level >= 5) {
    const base = s.hookName.replace(/^use/, '');
    out.push(
      [
        jsdoc(['무한 스크롤 첫 페이지 미리 불러오기']).trimEnd(),
        `export const prefetch${base}Infinite = (queryClient: QueryClient${t ? `, params: ${t}` : ''}) =>`,
        `  queryClient.prefetchInfiniteQuery(${opts});`,
      ].join('\n'),
    );
  }
  return out.join('\n\n');
}
