/** 1단계 코드 부르기 — 레벨마다 다른 인자 모양을 여기 한 곳에서 (흐름형 모듈이 같이 쓴다) */
import { accessExpr, type Arg, analyzeScreen, type ApiInput, argsFor, buildSpec, defaultApiSettings, type FieldAccess, type FieldRole, infiniteHook, inlineQueryOptions, positionalArgs, propKey, roleOf, type ScreenAnalysis, screenKey, type Spec } from '@/entities/api';
import { pathOf } from '@/shared/config/structure';
import { importSpec } from '@/shared/lib/modulePath';
import type { ModuleItem } from '../model/types';
import type { Ctx, Uses } from './ctx';

export const specOf = (c: Ctx, api: ApiInput): Spec => buildSpec(api, defaultApiSettings(), c.level);
const from = (c: Ctx, path: string, kind: 'api' | 'queries' | 'mutations', d: string) => importSpec(c.rule, path, pathOf(c.rule, kind, { d })!);

/** { a: x, b } — 이름과 식이 같으면 줄여 쓴다 */
export const objectLit = (o: [string, string][]): string => (o.length ? `{ ${o.map(([k, v]) => (k === v ? k : `${propKey(k)}: ${v}`)).join(', ')} }` : '{}');

/** 요청 값 이름 → 식 */
export type Values = Record<string, string>;
const pick = (names: string[], v: Values): [string, string][] => names.filter((n) => v[n] !== undefined).map((n) => [n, v[n]]);
const bodyNames = (s: Spec) => (s.bodyFields ?? []).map((f) => f.name);

/** L4+ 의 Params 객체 */
function paramsLit(s: Spec, v: Values): string {
  const pq = [...s.pathParams, ...s.queryParams].map((r) => r.name);
  if (s.bodyMode === 'exampleWhole') return objectLit([...pick(pq, v), ['body', v.body ?? '{}']]);
  return objectLit(pick([...pq, ...(s.bodyMode === 'rows' ? s.bodyRows.map((r) => r.name) : bodyNames(s))], v));
}
const argExpr = (s: Spec, a: Arg, v: Values): string => (a.name === 'body' && s.bodyFields ? objectLit(pick(bodyNames(s), v)) : (v[a.name] ?? 'undefined'));
/** 위치 인자 — 뒤쪽의 빈 인자는 뺀다 */
function tuple(s: Spec, v: Values): string[] {
  const out = positionalArgs(s).map((a) => argExpr(s, a, v));
  while (out.length && out[out.length - 1] === 'undefined') out.pop();
  return out;
}

/** 조회 한 줄 — const { names } = … */
export function queryLine(c: Ctx, u: Uses, path: string, api: ApiInput, v: Values = {}, names = 'data, isLoading, isError, error, refetch'): string {
  const s = specOf(c, api);
  if (c.level === 1) {
    u.add('@tanstack/react-query', 'useQuery').add(from(c, path, 'api', s.domain), s.fnName);
    const args = tuple(s, v);
    return `const { ${names} } = useQuery({ queryKey: ${screenKey(s, args.filter((a) => a !== 'undefined'))}, queryFn: () => ${s.fnName}(${args.join(', ')})${inlineQueryOptions(s)} });`;
  }
  u.add(from(c, path, 'queries', s.domain), s.hookName);
  if (c.level <= 3) return `const { ${names} } = ${s.hookName}(${tuple(s, v).join(', ')});`;
  const p = argsFor(s).find((a) => a.name === 'params');
  const lit = paramsLit(s, v);
  return `const { ${names} } = ${s.hookName}(${p && (lit !== '{}' || !p.optional) ? lit : ''});`;
}

/** 이어지는 조회 한 줄 (L2+) — 커서 · 페이지는 훅이 정하므로 넘기지 않는다 */
export function infiniteLine(c: Ctx, u: Uses, path: string, api: ApiInput, v: Values): string {
  const s = specOf(c, api);
  const hook = infiniteHook(s);
  const taken = s.infinite!.param.name;
  u.add(from(c, path, 'queries', s.domain), hook);
  const own = Object.fromEntries(Object.entries(v).filter(([k]) => k !== taken));
  const none = s.pathParams.length + s.queryParams.length <= 1;
  const list = positionalArgs(s).filter((a) => a.name !== taken).map((a) => argExpr(s, a, own));
  while (list.length && list[list.length - 1] === 'undefined') list.pop();
  return `const { data, isLoading, isError, error, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = ${hook}(${c.level >= 4 ? (none ? '' : paramsLit(s, own)) : list.join(', ')});`;
}

/** 변경 훅 한 줄과 mutate · mutateAsync 에 넘길 인자 식 */
export function mutation(c: Ctx, u: Uses, path: string, api: ApiInput, name: string): { line: string; args: (v: Values) => string } {
  const s = specOf(c, api);
  if (c.level === 1) {
    u.add('@tanstack/react-query', 'useMutation').add(from(c, path, 'api', s.domain), s.fnName);
    return { line: `const ${name} = useMutation({ mutationFn: (args: Parameters<typeof ${s.fnName}>) => ${s.fnName}(...args) });`, args: (v) => `[${tuple(s, v).join(', ')}]` };
  }
  u.add(from(c, path, 'mutations', s.domain), s.hookName);
  return {
    line: `const ${name} = ${s.hookName}();`,
    args: (v) => {
      if (c.level >= 4) return s.paramsArgType ? paramsLit(s, v) : '';
      const list = positionalArgs(s);
      if (!list.length) return '';
      if (list.length === 1) return argExpr(s, list[0], v);
      return objectLit(list.filter((a) => a.name === 'body' || v[a.name] !== undefined).map((a) => [a.name, argExpr(s, a, v)]));
    },
  };
}

/** API 함수를 바로 부르는 식 — 훅이 없는 자리(버튼을 눌러 조회하는 중복 확인) */
export function apiCall(c: Ctx, u: Uses, path: string, api: ApiInput, v: Values): string {
  const s = specOf(c, api);
  u.add(from(c, path, 'api', s.domain), c.level <= 2 ? s.fnName : s.apiObj);
  const lit = paramsLit(s, v);
  return `${c.level <= 2 ? s.fnName : `${s.apiObj}.${s.fnName}`}(${c.level >= 4 ? (s.paramsArgType ? lit : '') : tuple(s, v).join(', ')})`;
}

/** 응답 타입 식 — API 함수의 반환에서 꺼내 응답이 바뀌면 같이 바뀐다 */
export function responseType(c: Ctx, u: Uses, path: string, api: ApiInput): string {
  const s = specOf(c, api);
  u.type(from(c, path, 'api', s.domain), c.level <= 2 ? s.fnName : s.apiObj);
  return `Awaited<ReturnType<typeof ${c.level <= 2 ? s.fnName : `${s.apiObj}.${s.fnName}`}>>`;
}

/* ───────── 응답 필드 고르기 ───────── */

/** 화면에 쓸 자리 → 어울리는 역할 (앞의 것이 먼저) */
const WANT: Record<string, FieldRole[]> = { title: ['title', 'text'], text: ['longText', 'text'], image: ['image'], href: ['link'], tag: ['status', 'text'], money: ['money', 'number'], date: ['date'] };

/** 역할로는 가릴 수 없는 자리 — 필드 이름이 먼저다 (question 은 제목, answer 는 내용, categoryName 은 분류) */
const NAMED: Record<string, RegExp> = { title: /^(title|subject|question|headline|name)$|(Title|Subject|Question)$/i, text: /^(answer|content|contents|description|summary|body|text|subtitle)$|(Content|Description|Answer)$/i, tag: /categor|^(type|group|tag|kind)|(Type|Group)Name$/i, image: /image|thumbnail|photo|banner.*url/i, writer: /writer|author|nickname|user_?name|member_?name/i, rating: /rating|score|star/i, href: /^(link|href)|link_?url$/i };

const isPrim = (f: FieldAccess, ...t: string[]) => f.shape.kind === 'prim' && (!t.length || t.includes(f.shape.t));
/** 고를 수 있는 필드 — 글자로 보일 수 있는 값 */
export const plainFields = (a: ScreenAnalysis) => a.fields.filter((f) => isPrim(f, 'string', 'number'));

/** 그 자리에 쓸 필드 — 직접 고른 것(options.f_자리, '-' = 쓰지 않음), 없으면 역할로 */
export function fieldFor(a: ScreenAnalysis, item: Pick<ModuleItem, 'options'>, spot: string, taken: (FieldAccess | undefined)[] = []): FieldAccess | undefined {
  const own = item.options[`f_${spot}`];
  if (own === '-') return undefined;
  const list = plainFields(a).filter((f) => !taken.includes(f));
  if (own) return list.find((f) => f.key === own);
  const top = list.filter((f) => f.path.length === 1);
  const named = NAMED[spot] && top.find((f) => isPrim(f, spot === 'rating' ? 'number' : 'string') && NAMED[spot].test(f.key));
  if (named) return named;
  // 분류로 보이는 필드는 제목 · 내용으로 쓰지 않는다. 분류는 이름으로만 정한다
  if (spot === 'tag') return undefined;
  for (const role of WANT[spot] ?? []) {
    const hit = top.find((f) => !NAMED.tag.test(f.key) && roleOf(f.key, f.shape).role === role);
    if (hit) return hit;
  }
  return undefined;
}

/** 글자 식 — 비어 있을 수 있으면 undefined 로 */
export const textExpr = (f: FieldAccess): string => {
  const e = accessExpr('row', f);
  if (isPrim(f, 'string')) return f.nullable ? `${e} ?? undefined` : e;
  return f.nullable ? `${e} == null ? undefined : String(${e})` : `String(${e})`;
};
/** 꼭 있어야 하는 글자 식 */
export const mustText = (f: FieldAccess): string => (isPrim(f, 'string') ? (f.nullable ? `${accessExpr('row', f)} ?? ''` : accessExpr('row', f)) : `String(${accessExpr('row', f)}${f.nullable ? " ?? ''" : ''})`);

