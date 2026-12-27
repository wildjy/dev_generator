/**
 * 화면(3단계)이 1단계 훅 · 함수를 부르는 인자와 밖에서 받는 props.
 * 3단계는 이대로 화면을 만들고, 4단계 페이지는 같은 계산으로 어떤 props 를 넘길지 정한다 (한 곳에서만 계산).
 */
import type { Level } from '@/shared/lib/generator';
import type { Spec } from '../../model/spec.types';
import type { ParamRow } from '../../model/types';
import { defaultApiSettings } from '../../model/defaults';
import type { ComponentInput } from '../../model/screen.types';
import { buildSpec } from '../../model/spec';
import { argsFor, positionalArgs } from '../args';
import { infiniteHook } from '../infinite';
import { analyzeScreen, type FieldAccess, type ScreenAnalysis } from '../uiPlan';

/** 계산에 필요한 것 — 3단계 생성 문맥(Ctx)이 이 모양을 만족한다 */
export interface CallCtx {
  spec: Spec;
  a: ScreenAnalysis;
  level: Level;
  /** 더 보기 (무한 스크롤 훅) */
  more: boolean;
  /** 1단계 조회 훅 이름 */
  hook: string;
}

const quote = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
/** 이름으로 넘기는 요청 값 — 경로 · 쿼리 · 본문 행 */
export const requestRows = (s: Spec): ParamRow[] => [...s.pathParams, ...s.queryParams, ...(s.bodyMode === 'rows' ? s.bodyRows : [])];

export interface Call {
  /** props 줄 (이름 · 타입 · 선택) */
  props: { name: string; type: string; optional: boolean; doc?: string }[];
  /** 훅 · 함수에 넘길 식 */
  args: string[];
  /** 페이지 번호 상태가 필요 */
  page: boolean;
  /** L1 enabled 조건 (조회 조건 인자) */
  gate: string;
}

const conv = (p: ParamRow | undefined, expr: string) => (p?.type === 'string' ? `String(${expr})` : expr);

/** 훅(L2+) · API 함수(L1) 인자 — 페이지 · 크기는 화면이 정하고, 나머지는 props 로 받는다 */
export function callOf(c: CallCtx): Call {
  const s = c.spec;
  const a = c.a;
  // 더 보기 훅은 페이지 · 커서를 스스로 정하므로 인자에서 뺀다
  const pageName = c.more ? undefined : a.pageParam?.name;
  const sizeName = a.sizeParam?.name;
  const taken = c.more ? s.infinite!.param.name : undefined;
  const callee = c.level === 1 ? s.fnName : c.hook;
  const gateArg = s.enabledBy ? [{ name: s.enabledBy, type: 'string', optional: false }] : [];
  const out: Call = { props: [], args: [], page: !!pageName, gate: '' };
  const sub = (name: string) => (name === pageName ? conv(a.pageParam, 'page') : name === sizeName ? conv(a.sizeParam, 'PAGE_SIZE') : undefined);
  if (c.level === 1) {
    positionalArgs(s).forEach((arg, i) => {
      const x = sub(arg.name);
      if (x) out.args.push(x);
      else {
        out.props.push({ name: arg.name, type: `Parameters<typeof ${callee}>[${i}]`, optional: arg.optional, doc: arg.desc });
        out.args.push(arg.name);
      }
    });
    if (s.enabledBy) {
      out.props.push({ name: s.enabledBy, type: 'string', optional: false, doc: '조회 조건 (비어 있으면 요청하지 않는다)' });
      out.gate = s.enabledBy;
    }
    return out;
  }
  if (c.level <= 3) {
    positionalArgs(s, gateArg).filter((arg) => arg.name !== taken).forEach((arg, i) => {
      const x = sub(arg.name);
      if (x) out.args.push(x);
      else {
        out.props.push({ name: arg.name, type: `Parameters<typeof ${callee}>[${i}]`, optional: arg.optional, doc: arg.desc });
        out.args.push(arg.name);
      }
    });
    return out;
  }
  // L4+: Params 객체 하나 (+ enabled 조건)
  // 더 보기 훅의 Params 에는 페이지 · 커서가 없고, 그것뿐이면 인자도 없다
  const noParams = c.more && s.pathParams.length + s.queryParams.length <= 1;
  argsFor(s, gateArg).filter((arg) => !(noParams && arg.name === 'params')).forEach((arg, i) => {
    if (arg.name === 'params' && (pageName || sizeName)) {
      const omit = [pageName, sizeName].filter((x): x is string => !!x);
      const rest = requestRows(s).filter((r) => !omit.includes(r.name) && r.name !== taken);
      const fill = omit.map((nm) => (sub(nm) === nm ? nm : `${nm}: ${sub(nm)}`)).join(', ');
      if (rest.length) {
        out.props.push({ name: 'params', type: `Omit<NonNullable<Parameters<typeof ${callee}>[${i}]>, ${omit.map(quote).join(' | ')}>`, optional: false, doc: '조회 조건 (페이지는 화면이 정한다)' });
        out.args.push(`{ ...params, ${fill} }`);
      } else out.args.push(`{ ${fill} }`);
      return;
    }
    out.props.push({ name: arg.name, type: `Parameters<typeof ${callee}>[${i}]`, optional: arg.optional && !c.more, doc: arg.desc });
    out.args.push(arg.name);
  });
  return out;
}

/** 화면 밖에서 받는 조회 조건 — 탭 · 정렬로 고르는 값은 뺀다. L4+ 는 params 안에서 빠지고, 남는 값이 없으면 params 도 없다 */
export function screenProps(c: CallCtx, own: string[], call: Call = callOf(c)): Call['props'] {
  if (c.level <= 3) return call.props.filter((p) => !own.includes(p.name));
  const hidden = [...own, c.a.sizeParam?.name, c.more ? c.spec.infinite!.param.name : c.a.pageParam?.name];
  return call.props.filter((p) => p.name !== 'params' || !own.length || requestRows(c.spec).some((r) => !hidden.includes(r.name)));
}

/** 행을 누르면 상세로 넘길 필드 (onSelect 를 만드는 조건) — 없으면 null */
export function selectField(input: ComponentInput, a: ScreenAnalysis): FieldAccess | null {
  if (!input.linkDetail || !input.detail || a.kind !== 'list') return null;
  return a.fields.find((x) => x.key === input.detail!.field && x.path.length === 1) ?? null;
}

/** 3단계 입력 → 그 화면이 밖에서 받는 props · 요청 값 (4단계 페이지가 넘길 것을 정한다) */
export function screenCall(input: ComponentInput, level: Level) {
  const spec = buildSpec(input.api!, defaultApiSettings(), level);
  const a = analyzeScreen(input.api!);
  const more = !!input.more && a.kind === 'list' && !!spec.infinite && level >= 2;
  const rows = requestRows(spec);
  const own = a.kind === 'list' ? [input.tabs, input.sort].flatMap((p) => (p && p.options.length && rows.some((r) => r.name === p.param) ? [p.param] : [])) : [];
  /** 화면이 스스로 정하는 값 — 페이지 · 크기 · 커서 · 탭 · 정렬 */
  const hidden = [...own, a.pageParam?.name, a.sizeParam?.name, more ? spec.infinite!.param.name : undefined];
  const search = a.kind === 'list' && input.withSearch && !!input.form;
  return { spec, a, select: selectField(input, a), props: search ? [] : screenProps({ spec, a, level, more, hook: more ? infiniteHook(spec) : spec.hookName }, own), rows: rows.filter((r) => !hidden.includes(r.name)), search };
}
