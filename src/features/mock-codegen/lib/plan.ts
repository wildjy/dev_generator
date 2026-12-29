/**
 * API 하나 → 목 · 테스트에 필요한 값 — 보낼 값, 기대하는 요청, 돌려줄 응답, 훅 인자.
 * 1단계 코드의 이름 · 인자 모양은 같은 명세(buildSpec)와 인자 규칙(callArgs)에서 계산한다.
 */
import { argsFor, buildApiGuide, buildSpec, type ApiInput, defaultApiSettings, defaultValue, enabledArgs, enabledSample, infiniteHook, isArrayType, isFileType, mutationVars, paramsObj, parseExample, type ParamRow, positionalArgs, queryHookArgs, requestRows, requiredPrimRows, schemaShape, type Spec } from '@/entities/api';
import type { Level } from '@/shared/lib/generator';
import { Raw } from './print';

type Group = Record<string, string | string[]>;

export interface Plan {
  spec: Spec;
  title: string;
  /** 요청 함수를 부르는 식 (productApi.fetchProducts · fetchProducts) */
  call: string;
  callArgs: unknown[];
  /** 목 경로 — /api/v1/products/:productId, 글자로 적을 수 없으면 정규식 */
  path: string | RegExp;
  /** 보내야 하는 주소 (예시 값을 채움) */
  sentPath: string;
  sentQuery: Group;
  /** 보내야 하는 본문 (없으면 undefined) */
  sentBody: unknown;
  /** 돌려줄 값 (래퍼를 벗긴 응답) — 응답이 없으면 undefined */
  data: unknown;
  /** 래퍼에서 data 말고 함께 오는 값 */
  wrap?: { key: string; rest: Record<string, unknown> };
  /** 응답 값의 이름 (getProductsMock) · 만들기 함수 이름 (makeGetProductsMock) */
  dataName: string;
  makeName: string;
  /** 일부만 바꿀 수 있는 응답(객체)인지 */
  isObject: boolean;
  hook: { name: string; args: unknown[]; closed: unknown[] | null; infinite?: { name: string; args: unknown[]; closed: unknown[] | null } } | null;
  /** 변경 훅의 mutate 인자 */
  vars: unknown[];
  /** 파일을 보내는 API — 훅 테스트(jsdom)에서는 도구에 따라 보낼 수 없다 */
  hasFile: boolean;
  required: { query: string[]; body: string[] };
}

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** 사용 가이드의 예시 값(문서 example · 선택지 · 규칙) → 그 타입의 값 */
function valueOf(r: ParamRow, text: string | undefined): unknown {
  const t = text?.trim();
  if (!t || isFileType(r.type)) return defaultValue(r.type);
  if (isArrayType(r.type)) {
    const items = t.split(',').map((x) => x.trim()).filter(Boolean);
    if (r.type !== 'number[]') return items.length ? items : defaultValue(r.type);
    const nums = items.map(Number).filter(Number.isFinite);
    return nums.length ? nums : defaultValue(r.type);
  }
  if (r.type === 'number') return Number.isFinite(Number(t)) ? Number(t) : 1;
  if (r.type === 'boolean') return t === 'true';
  return t;
}

/** 이름 하나에 값이 여럿이면 배열 — 생성 코드의 readRequest 와 같은 모양 */
function grouped(rows: ParamRow[], values: Record<string, unknown>): Group {
  const text = (v: unknown) => (v instanceof File ? v.name : String(v));
  const out: Group = {};
  for (const r of rows) {
    const v = values[r.name];
    const list = (Array.isArray(v) ? v : [v]).map(text);
    if (list.length) out[r.name] = list.length === 1 ? list[0] : list;
  }
  return out;
}

const PARAM = /\{([^{}]+)\}/g;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/** {id} → :id. 한 칸이 통째로 값이 아니거나(예: {id}:cancel) 특수 글자가 있으면 정규식으로 */
export function mockPath(rawPath: string): string | RegExp {
  const plain = rawPath.split('/').every((seg) => /^\{\w+\}$/.test(seg) || /^[\w\-.~]*$/.test(seg));
  if (plain) return rawPath.replace(PARAM, ':$1');
  const body = rawPath
    .split(/(\{[^{}]+\})/)
    .map((x) => (/^\{.+\}$/.test(x) ? '[^/]+' : esc(encodeURI(x))))
    .join('');
  return new RegExp(`${body}$`);
}

/** 조건을 닫았을 때(요청하면 안 되는 값) — 조건이 없으면 null */
function closedValues(s: Spec, v: Record<string, unknown>, skip?: string): Record<string, unknown> | null {
  if (s.enabledBy) return { ...v, [s.enabledBy]: s.enabledByType === 'boolean' ? false : '' };
  const row = requiredPrimRows(s).find((r) => r.name !== skip);
  if (!row) return null;
  return { ...v, [row.name]: isArrayType(row.type) ? [] : row.type === 'number' ? new Raw('undefined as never') : isFileType(row.type) ? new Raw('undefined as never') : '' };
}

function infiniteArgs(s: Spec, level: Level, v: Record<string, unknown>): unknown[] {
  const page = s.infinite!.param.name;
  if (level <= 3) return positionalArgs(s, enabledArgs(s)).filter((a) => a.name !== page).map((a) => v[a.name]);
  const { [page]: _page, ...rest } = (paramsObj(s, v) ?? {}) as Record<string, unknown>;
  const none = s.pathParams.length + s.queryParams.length <= 1;
  return argsFor(s, enabledArgs(s)).filter((a) => !(none && a.name === 'params')).map((a) => (a.name === 'params' ? rest : v[a.name]));
}

export function planApi(input: ApiInput, level: Level): Plan {
  const s = buildSpec(input, defaultApiSettings(), level);
  const fill = buildApiGuide(input, s).fill;
  const v: Record<string, unknown> = {};
  for (const r of requestRows(s)) v[r.name] = valueOf(r, fill[r.name]);
  const bodyEx = parseExample(input.bodyExample);
  if (s.bodyMode === 'exampleFields' || s.bodyMode === 'exampleWhole') v.body = bodyEx.ok ? bodyEx.value : {};
  if (s.enabledBy) v[s.enabledBy] = enabledSample(s);

  // 응답 — 래퍼가 있으면 꺼낸 값만 목 데이터로 두고, 나머지(code · message)는 요청 처리에 적는다
  let data: unknown;
  let wrap: Plan['wrap'];
  if (s.respKind === 'json') {
    const ex = parseExample(input.responseExample);
    data = ex.ok ? ex.value : {};
    if (s.wrapper && isObj(data)) {
      const { [s.wrapper.key]: inner, ...rest } = data;
      wrap = { key: s.wrapper.key, rest };
      data = inner;
    }
  } else if (s.respKind === 'text') data = input.responseExample.trim() || '목 응답';
  else if (s.respKind === 'blob') data = '목 파일 내용';

  // L4 부터 경로 값은 encodeURIComponent 로 감싸 보낸다
  const filled = s.rawPath.replace(PARAM, (_, n: string) => (level >= 4 ? encodeURIComponent(String(v[n])) : String(v[n])));
  const sentPath = new URL(filled, 'http://localhost').pathname;
  const sentBody = s.bodyMode === 'none' ? undefined : s.multipart ? grouped(s.bodyRows, v) : s.bodyMode === 'rows' ? Object.fromEntries(s.bodyRows.map((r) => [r.name, v[r.name]])) : v.body;

  const callArgs = level <= 3 ? positionalArgs(s).map((a) => v[a.name]) : s.paramsArgType ? [paramsObj(s, v)] : [];
  const vars = mutationVars(s, level, v);
  const closed = closedValues(s, v);
  const closedInf = s.infinite ? closedValues(s, v, s.infinite.param.name) : null;
  const hook = (x: Record<string, unknown>) => queryHookArgs(s, level, x);
  return {
    spec: s,
    title: `${oneTitle(s)} (${s.method} ${s.rawPath})`,
    call: level >= 3 ? `${s.apiObj}.${s.fnName}` : s.fnName,
    callArgs,
    path: mockPath(s.rawPath),
    sentPath,
    sentQuery: grouped(s.queryParams, v),
    sentBody,
    data,
    wrap,
    dataName: `${s.fnName}Mock`,
    makeName: `make${upper(s.fnName)}Mock`,
    isObject: s.respKind === 'json' && isObj(data) && s.respExpr !== 'unknown',
    hook:
      level === 1
        ? null
        : s.isMutation
          ? { name: s.hookName, args: [], closed: null }
          : {
              name: s.hookName,
              args: hook(v),
              closed: closed && hook(closed),
              infinite: s.infinite ? { name: infiniteHook(s), args: infiniteArgs(s, level, v), closed: closedInf && infiniteArgs(s, level, closedInf) } : undefined,
            },
    vars: vars === undefined ? [] : [vars],
    hasFile: s.bodyRows.some((r) => isFileType(r.type)),
    required: {
      query: s.queryParams.filter((r) => r.required).map((r) => r.name),
      // 예시만 있는 본문은 필수 여부를 알 수 없다 (모두 필수로 짐작한 값) — 문서 스키마가 있을 때만 검사한다
      body: s.bodyMode === 'rows' ? s.bodyRows.filter((r) => r.required).map((r) => r.name) : schemaShape(input.schema?.body, input.bodyExample) ? (s.bodyFields ?? []).filter((f) => f.row?.required).map((f) => f.name) : [],
    },
  };
}

const oneTitle = (s: Spec) => s.desc.replace(/\s+/g, ' ').trim() || s.fnName;

/* ───────────── 요청 처리 순서 ───────────── */

/** 목 경로 → 요청 주소와 맞춰 보는 식 (앞부분은 무엇이든 — 생성 코드의 '*' 와 같다) */
const matcher = (p: string | RegExp) => (typeof p === 'string' ? new RegExp(`${p.split('/').map((x) => (x.startsWith(':') ? '[^/]+' : esc(x))).join('/')}$`) : p);
const covers = (a: Plan, b: Plan) => a.spec.method === b.spec.method && matcher(a.path).test(b.sentPath);
const depth = (p: Plan) => p.spec.rawPath.split('/').length;
const holes = (p: Plan) => p.spec.pathParams.length;

/** 좁은 경로부터 — /admin/codes 는 /codes 보다, /products/best 는 /products/:id 보다 먼저 맞춰 봐야 한다 */
export const inOrder = (plans: Plan[]) => [...plans].sort((a, b) => depth(b) - depth(a) || holes(a) - holes(b));

/** 도메인 순서 — 다른 도메인의 요청까지 받아 가는 넓은 경로가 뒤로 가게. 서로 겹치면 clash 에 남긴다 */
export function orderDomains(groups: Plan[][]): { groups: Plan[][]; clash: [Plan, Plan][] } {
  const steals = (a: Plan[], b: Plan[]) => a.some((x) => b.some((y) => covers(x, y)));
  const out: Plan[][] = [];
  for (const g of groups) {
    const at = out.findIndex((o) => steals(o, g));
    if (at < 0) out.push(g);
    else out.splice(at, 0, g);
  }
  const clash: [Plan, Plan][] = [];
  out.forEach((a, i) => out.slice(i + 1).forEach((b) => a.forEach((x) => b.forEach((y) => covers(x, y) && clash.push([x, y])))));
  return { groups: out, clash };
}
