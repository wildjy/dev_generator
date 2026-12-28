/**
 * 조건 규칙 — 상태 값에 따른 버튼 막기 · 안내 문구, 오류 번호별 안내 (3단계 화면 · 4단계 페이지가 같이 쓴다).
 * 규칙은 사용자가 직접 고른다 (짐작해 만들지 않는다). 규칙이 없으면 생성 코드는 규칙이 없던 때와 같다.
 */
import type { ButtonKey, ButtonRule, ComponentInput, ErrorPlan, FieldMatch } from '../model/screen.types';
import type { ApiInput } from '../model/types';
import { matchValues } from './matchValues';
import { analyzeScreen, type FieldAccess, type ScreenAnalysis } from './uiPlan';

export const BUTTON_LABEL: Record<ButtonKey, string> = { edit: '수정', remove: '삭제', bulk: '선택' };
/** 이유를 적지 않았을 때 보일 글 */
export const DEFAULT_REASON: Record<ButtonKey, string> = { edit: '지금 상태에서는 수정할 수 없습니다.', remove: '지금 상태에서는 삭제할 수 없습니다.', bulk: '지금 상태에서는 선택할 수 없습니다.' };

export { matchValues };

export interface MatchField {
  key: string;
  label: string;
  /** 고를 수 있는 값 — 비면 사용자가 적는다 */
  options: { value: string; label: string }[];
}

/** 조건으로 고를 수 있는 필드 — 단순 값 하나인 필드. 선택지를 아는 필드 먼저 */
export function matchFields(a: ScreenAnalysis, columns: ComponentInput['columns'] = []): MatchField[] {
  const list = a.fields.flatMap((f): MatchField[] => {
    if (f.shape.kind !== 'prim') return [];
    const col = columns.find((c) => c.key === f.key);
    const label = col?.label.trim() || f.desc?.trim() || f.key;
    if (f.shape.t === 'boolean') return [{ key: f.key, label, options: [{ value: 'true', label: '참 (true)' }, { value: 'false', label: '거짓 (false)' }] }];
    const known = (f.shape.enum ?? []).map((v) => ({ value: String(v), label: col?.options.find((o) => String(o.value) === String(v))?.label || String(v) }));
    return [{ key: f.key, label, options: known }];
  });
  const rank = (f: MatchField) => (columns.some((c) => c.key === f.key && c.role === 'status') ? 0 : f.options.length ? 1 : 2);
  return list.map((f, i) => ({ f, i })).sort((x, y) => rank(x.f) - rank(y.f) || x.i - y.i).map((x) => x.f);
}

const fieldOf = (a: ScreenAnalysis, key: string): FieldAccess | undefined => a.fields.find((f) => f.key === key && f.shape.kind === 'prim');

export interface ActiveRule {
  key: ButtonKey;
  acc: FieldAccess;
  values: string[];
  hide: boolean;
  reason: string;
}

const ruleOf = (a: ScreenAnalysis, key: ButtonKey, r: ButtonRule | undefined): ActiveRule[] => {
  const acc = r && fieldOf(a, r.field);
  const values = r ? matchValues(r) : [];
  return r && acc && values.length ? [{ key, acc, values, hide: !!r.hide, reason: r.reason.trim() || DEFAULT_REASON[key] }] : [];
};

/** 상세의 수정 · 삭제 버튼 조건 — 쓸 수 있는 것만 */
export const itemRules = (v: ComponentInput, a: ScreenAnalysis = analyzeScreen(v.api!)): ActiveRule[] => (a.kind === 'detail' ? [...ruleOf(a, 'remove', v.rules?.remove), ...ruleOf(a, 'edit', v.rules?.edit)] : []);
/** 목록의 체크박스 조건 — 일괄 처리를 켰을 때만 */
export const bulkRule = (v: ComponentInput, a: ScreenAnalysis): ActiveRule | null => (a.kind === 'list' && v.bulk ? (ruleOf(a, 'bulk', v.rules?.bulk)[0] ?? null) : null);

/** 상태별 안내 문구 — 상세만 */
export function noticePlan(v: ComponentInput, a: ScreenAnalysis) {
  const acc = v.notice && a.kind === 'detail' ? fieldOf(a, v.notice.field) : undefined;
  const items = (v.notice?.items ?? []).map((x) => ({ ...x, value: x.value.trim(), text: x.text.trim() })).filter((x) => x.value && x.text);
  return acc && items.length ? { acc, items } : null;
}

/** 처음 채워 주는 오류 번호 */
export const ERROR_PRESETS: ErrorPlan[] = [
  { status: 404, text: '없는 항목입니다. 지워졌거나 주소가 잘못되었을 수 있습니다.', server: false, act: 'back' },
  { status: 403, text: '볼 수 있는 권한이 없습니다.', server: false, act: 'none' },
  { status: 422, text: '지금은 볼 수 없습니다.', server: true, act: 'none' },
];

/** 화면이 조회하는 API — 입력 화면은 지금 값을 주는 상세 조회. 조회가 없으면 null */
export const readApi = (v: ComponentInput): ApiInput | null => (!v.api ? null : v.api.purpose === 'query' ? v.api : (v.source ?? null));

/** "목록으로" 버튼을 둘 수 있는 화면 — 목록 자신과 입력 화면은 돌아갈 곳을 스스로 알 수 없다 */
export const canGoBack = (v: ComponentInput): boolean => !!v.api && ['detail', 'file'].includes(analyzeScreen(v.api).kind);

/** 오류 번호별 안내 — 조회가 있는 화면만. 돌아갈 곳이 없는 화면의 "목록으로" 는 안내만 */
export function errorPlans(v: ComponentInput): ErrorPlan[] {
  if (!readApi(v)) return [];
  const back = canGoBack(v);
  return (v.errors ?? []).map((e) => (e.act === 'back' && !back ? { ...e, act: 'none' as const } : e));
}
/** 화면이 onBack(목록으로)을 받는지 */
export const hasBack = (v: ComponentInput) => errorPlans(v).some((e) => e.act === 'back');

/* ───────────────────────── 검증 ───────────────────────── */

/** 규칙 검증 — 비면 통과. 켜 두고 덜 적은 것 · 응답에서 사라진 필드를 알린다 */
export function conditionErrors(v: ComponentInput): string[] {
  if (!v.api) return [];
  const a = analyzeScreen(v.api);
  const errs: string[] = [];
  /** 선택지를 아는 필드인데 거기 없는 값 — 그 조건은 영영 맞지 않는다 */
  const checkKnown = (what: string, key: string, values: string[]) => {
    const known = matchFields(a, v.columns).find((f) => f.key === key)?.options.map((o) => o.value) ?? [];
    const lost = known.length ? values.filter((x) => !known.includes(x)) : [];
    if (lost.length) errs.push(`② ${what}의 값 ${lost.join(', ')} 이(가) ${key} 의 선택지에 없습니다.`);
  };
  const check = (what: string, m: FieldMatch | undefined) => {
    if (!m) return;
    if (!fieldOf(a, m.field)) return errs.push(`② ${what} 조건의 필드 "${m.field}" 이(가) 지금 응답에 없습니다 — 다시 고르거나 끄세요.`);
    const values = matchValues(m);
    if (!values.length) errs.push(`② ${what} 조건의 값을 하나 이상 고르세요.`);
    checkKnown(`${what} 조건`, m.field, values);
    const sh = fieldOf(a, m.field)!.shape;
    if (sh.kind === 'prim' && sh.t === 'number' && values.some((x) => Number.isNaN(Number(x)))) errs.push(`② ${what} 조건의 ${m.field} 은(는) 숫자입니다 — 값을 숫자로 적어 주세요.`);
  };
  if (a.kind === 'detail') {
    check('수정 버튼', v.rules?.edit);
    check('삭제 버튼', v.rules?.remove);
    if (v.notice) {
      if (!fieldOf(a, v.notice.field)) errs.push(`② 상태별 안내의 필드 "${v.notice.field}" 이(가) 지금 응답에 없습니다 — 다시 고르거나 끄세요.`);
      const rows = v.notice.items;
      const values = rows.map((x) => x.value.trim());
      checkKnown('상태별 안내', v.notice.field, rows.filter((x) => x.text.trim() && x.value.trim()).map((x) => x.value.trim()));
      if (!rows.some((x) => x.text.trim())) errs.push('② 상태별 안내 문구를 하나 이상 적어 주세요.');
      if (rows.some((x) => x.text.trim() && !x.value.trim())) errs.push('② 상태별 안내에 값이 빈 줄이 있습니다.');
      if (new Set(values).size < values.length) errs.push('② 상태별 안내에 같은 값이 두 번 있습니다.');
    }
  }
  if (a.kind === 'list' && v.bulk) check('체크박스', v.rules?.bulk);
  if (readApi(v) && v.errors) {
    const st = v.errors.map((e) => e.status);
    if (st.some((s) => !Number.isInteger(s) || s < 400 || s > 599)) errs.push('② 오류 번호는 400 ~ 599 로 적어 주세요.');
    if (new Set(st).size < st.length) errs.push('② 오류 번호별 안내에 같은 번호가 두 번 있습니다.');
    if (v.errors.some((e) => !e.text.trim())) errs.push('② 오류 번호별 안내 문구를 적어 주세요 (서버 메시지를 보일 때도 메시지가 비면 이 글을 씁니다).');
  }
  return errs;
}

/* ───────────────────────── 생성 코드 ───────────────────────── */

const q = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\s*\n\s*/g, ' ')}'`;
const key = (s: string) => (/^([A-Za-z_$][\w$]*|0|[1-9]\d{0,14})$/.test(s) ? s : q(s));

/** 버튼 조건 함수 이름 */
export const blockedName = (k: ButtonKey) => `${k}Blocked`;

/** 버튼 조건 — 막히면 이유, 아니면 null */
export const blockedDecl = (r: ActiveRule, exp = ''): string[] => [
  `/** ${BUTTON_LABEL[r.key]}${r.key === 'remove' ? '를' : '을'} 막는 조건 (${r.acc.key}) — 막히면 이유, 아니면 null. 화면의 버튼만 막는다: 요청은 서버도 거절해야 한다 */`,
  `${exp}const ${blockedName(r.key)} = (value: unknown): string | null => ([${r.values.map(q).join(', ')}].includes(String(value)) ? ${q(r.reason)} : null);`,
  '',
];

/** 상태별 안내 문구 */
export const noticeDecl = (p: NonNullable<ReturnType<typeof noticePlan>>, exp = ''): string[] => [
  `/** 상태(${p.acc.key})마다 보일 안내 — 적지 않은 값은 안내 없음 */`,
  "const STATUS_NOTICE: Record<string, { tone: 'info' | 'warn' | 'error'; text: string }> = {",
  ...p.items.map((x) => `  ${key(x.value)}: { tone: '${x.tone}', text: ${q(x.text)} },`),
  '};',
  `${exp}const statusNotice = (value: unknown) => STATUS_NOTICE[String(value)] as (typeof STATUS_NOTICE)[string] | undefined;`,
  '',
];

/** 오류 번호별 안내 — 번호는 error.response.status (ky 의 HTTPError) */
export const errorDecl = (plans: ErrorPlan[], exp = ''): string[] => [
  '/** 오류의 HTTP 상태 번호 — ky 의 HTTPError 는 error.response.status, 직접 만든 오류면 error.status. 네트워크 오류 · 시간 초과는 번호가 없다 */',
  'function httpStatus(error: Error & { response?: { status?: unknown }; status?: unknown }): number | undefined {',
  '  const status = error.response?.status ?? error.status;',
  "  return typeof status === 'number' ? status : undefined;",
  '}',
  '',
  '/** 오류 번호마다 보일 글과 버튼 — 적지 않은 번호 · 번호 없는 오류는 다시 시도 */',
  `${exp}function errorGuide(error: Error): { message: string; act: 'retry' | 'back' | 'none' } {`,
  '  switch (httpStatus(error)) {',
  ...plans.flatMap((e) => [`    case ${e.status}:`, `      return { message: ${e.server ? `error.message || ${q(e.text.trim())}` : q(e.text.trim())}, act: '${e.act}' };`]),
  '    default:',
  "      return { message: `불러오지 못했습니다. (${error.message})`, act: 'retry' };",
  '  }',
  '}',
  '',
];
