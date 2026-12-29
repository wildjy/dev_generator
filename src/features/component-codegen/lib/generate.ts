/**
 * UI 컴포넌트(3단계) 생성 — 목록 · 상세 화면 (+ 목록 위 검색 조건), 변경 API 는 입력 화면 (formScreen.ts).
 *   L1 한 파일(API 함수를 useQuery 로) · L2 1단계 훅 + 열 정의 + 로딩 · 오류 · 빈 화면 · 페이지 번호
 *   L3 표시 규칙 파일(라벨 · 배지 색 맵, 표기) · L4 뷰모델(순수 함수, satisfies 맵) · L5 정렬 · 모바일 카드 · 상세 두 칸
 * 화면 구조(목록 필드 · 개수 · 페이지 · key)는 생성할 때 응답에서 다시 분석하고(analyzeScreen), 열은 입력의 설계표를 따른다.
 */
import {
  type ActiveRule,
  analyzeScreen,
  blockedDecl,
  blockedName,
  bulkRule,
  errorDecl,
  errorPlans,
  type ErrorPlan,
  hasBack,
  itemRules,
  noticeDecl,
  noticePlan,
  bulkActions,
  cardsOnly,
  isNested,
  isPagingParam,
  isStat,
  argsFor,
  type Call,
  callOf,
  inBody,
  pickRows,
  requestRows,
  screenProps,
  selectField,
  buildSpec,
  defaultApiSettings,
  exampleFromShape,
  type FieldAccess,
  ind,
  jsxText,
  kebab,
  type Kit,
  AUTO_MORE,
  autoMoreDecl,
  FILE_VIEW,
  fileViewDecl,
  infiniteHook,
  kitOf,
  lowerFirst,
  type ParamRow,
  pascalCase,
  positionalArgs,
  prop,
  listRowsExpr,
  listRowType,
  type ScreenAnalysis,
  sharedUiImports,
  type Spec,
  toneOf,
  enabledArgs,
  enabledSample,
  inlineQueryOptions,
  screenKey,
} from '@/entities/api';
import type { GenerateResult, Level, OutputFile, Variants } from '@/shared/lib/generator';
import { pathOf, screenPathOf, structureOf, type StructureId, type StructureRule } from '@/shared/config/structure';
import { importSpec } from '@/shared/lib/modulePath';
import { loadStructure } from '@/shared/lib/project';
import type { ComponentInput, ComponentSettings, ControlPlan } from '../model/types';
import type { KitKind, ShapeKind } from '../model/constants';
import { formScreen } from './formScreen';
import { type Bulk, bulkBar, bulkImport, makeBulk } from './bulkBar';
import { accessExpr, blockExpr, newUses, optionKey, plainExpr, quote, richExpr, ruleNames, typePath, type Uses, viewField, type ViewField } from './cells';

const file = (path: string, code: string[]): OutputFile => ({ label: path.split('/').pop()!, path, code: code.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n' });

interface Col {
  key: string;
  label: string;
  role: ComponentInput['columns'][number]['role'];
  plan: ComponentInput['columns'][number];
  acc: FieldAccess;
}

/** 목록 위에서 고르는 값 하나 (탭 · 정렬) — 입력의 설계 + 1단계 파라미터 */
interface Control {
  row: ParamRow;
  options: ControlPlan['options'];
  /** 정렬 방향을 따로 받는 파라미터 (sortBy · order) */
  dir?: { param: ParamRow; asc: string; desc: string };
}

interface Ctx {
  input: ComponentInput;
  settings: ComponentSettings;
  level: Level;
  kitKind: KitKind;
  shape: ShapeKind;
  /** 객체 · 하위 목록을 안쪽 값까지 그리는 목록 (늘 카드) */
  full: boolean;
  spec: Spec;
  a: ScreenAnalysis;
  rule: StructureRule;
  cols: Col[];
  n: { comp: string; camel: string; props: string; data: string; row: string; view: string; toView: string };
  files: { view: string; model: string | null; index: string | null; format: string | null };
  hookFile: string;
  apiFile: string;
  hookFrom: (from: string) => string;
  apiFrom: (from: string) => string;
  warnings: string[];
  /** 행을 누르면 상세로 — 넘길 필드 */
  select: FieldAccess | null;
  tabs: Control | null;
  sort: Control | null;
  /** 체크박스 · 일괄 처리 */
  bulk: Bulk | null;
  /** 더 보기 (1단계 무한 스크롤 훅) */
  more: boolean;
  /** 목록 끝이 보이면 스스로 더 보기 */
  autoMore: boolean;
  /** 페이지 번호 없이 첫 페이지만 */
  noPages: boolean;
  /** 전부 받은 목록을 화면에서 나눠 보인다 */
  client: boolean;
  /** 전부 받은 목록 안에서 찾기 — 검색어를 볼 열 · 선택 상자로 거를 상태 열 */
  find: { words: Col[]; status: Col | null } | null;
  /** 1단계 조회 훅 이름 (더 보기면 무한 스크롤 훅) */
  hook: string;
  /** 상태 값에 따른 규칙 — 상세의 수정 · 삭제, 목록의 체크박스, 안내 문구, 오류 번호별 안내 */
  rules: ActiveRule[];
  lock: ActiveRule | null;
  notice: ReturnType<typeof noticePlan>;
  errors: ErrorPlan[];
}

function makeCtx(input: ComponentInput, settings: ComponentSettings, level: Level, variants: Variants, structure?: StructureId): Ctx {
  const api = input.api!;
  const spec = buildSpec(api, defaultApiSettings(), level);
  const a = analyzeScreen(api);
  const rule = structureOf(structure ?? loadStructure());
  const comp = pascalCase(input.name) || 'Screen';
  const camel = lowerFirst(comp);
  const f = kebab(comp);
  const d = spec.domain;
  const warnings: string[] = [];
  const cols: Col[] = [];
  const full = cardsOnly(input, a);
  for (const c of input.columns) {
    if (!c.show) continue;
    const acc = a.fields.find((x) => x.key === c.key);
    if (!acc) {
      warnings.push(`설계표의 ${c.key} 가 지금 응답 구조에 없어 뺐습니다 — ① 에서 다시 가져오면 설계표가 맞춰집니다.`);
      continue;
    }
    // 안쪽 값(nestedBlock)이 Y / N 이라 한 카드 안에서 표기가 섞이지 않게 바깥 참 · 거짓도 같은 표기로
    const plan = full && c.role === 'flag' ? { ...c, role: 'text' as const } : c;
    cols.push({ key: c.key, label: c.label.trim() || c.key, role: plan.role, plan, acc });
  }
  const flat = rule.id === 'flat';
  const hookFile = pathOf(rule, 'queries', { d })!;
  const apiFile = pathOf(rule, 'api', { d })!;
  const fill = (p: string) => p.replace(/\{domain\}/g, d);
  const model = level >= 3 ? screenPathOf(rule, 'model', { f, d, name: `${camel}.${level >= 4 ? 'view' : 'display'}.ts` }) : null;
  const sel = selectField(input, a);
  const rows = pickRows(spec);
  const control = (plan: ControlPlan | null | undefined, what: string): Control | null => {
    if (!plan || a.kind !== 'list') return null;
    const row = rows.find((r) => r.name === plan.param);
    if (!row) warnings.push(`${what} 파라미터 ${plan.param} 이(가) 지금 API 에 없어 뺐습니다.`);
    return row && plan.options.length ? { row, options: plan.options, dir: plan === input.sort ? a.sortParams?.find((h) => h.param.name === plan.param)?.dir : undefined } : null;
  };
  // 무한 스크롤 훅은 L2 부터 있다 — L1 은 일반 조회로
  const more = !!input.more && a.kind === 'list' && !!spec.infinite && level >= 2;
  const noPages = !!input.noPages && a.kind === 'list' && a.paging === 'pages' && !more;
  if (noPages) warnings.push('페이지 번호를 끄면 첫 페이지만 보입니다 — 나머지 항목으로 갈 방법이 없으니 짧은 목록에만 쓰세요.');
  const words = cols.filter((x) => ['title', 'text', 'longText', 'email', 'phone', 'id'].includes(x.role) && x.acc.shape.kind === 'prim');
  const state = cols.find((x) => x.role === 'status' && x.acc.shape.kind === 'prim' && x.plan.options.length > 1) ?? null;
  const find = input.clientSearch && a.kind === 'list' && a.whole && !more && (words.length || state) ? { words, status: state } : null;
  const action = input.bulk && a.kind === 'list' ? bulkActions(api, [input.bulk])[0] : undefined;
  return {
    bulk: action ? makeBulk(action, settings, level, rule.id) : null,
    tabs: control(input.tabs, '탭'),
    sort: control(input.sort, '정렬'),
    more,
    autoMore: more && !!input.autoMore,
    noPages,
    client: !!input.clientPages && a.kind === 'list' && !!a.whole && !more,
    find,
    hook: more ? infiniteHook(spec) : spec.hookName,
    rules: itemRules(input, a),
    lock: action ? bulkRule(input, a) : null,
    notice: noticePlan(input, a),
    errors: errorPlans(input),
    input,
    settings,
    level,
    kitKind: variants.kit === 'tailwind' ? 'tailwind' : 'sharedui',
    shape: variants.shape === 'cards' || full ? 'cards' : 'table',
    full,
    spec,
    a,
    rule,
    cols,
    n: {
      comp,
      camel,
      props: `${comp}Props`,
      data: `${comp}Data`,
      row: a.kind === 'list' ? `${comp}Row` : `${comp}Data`,
      view: a.kind === 'list' ? `${comp}RowView` : `${comp}View`,
      toView: a.kind === 'list' ? `to${comp}RowView` : `to${comp}View`,
    },
    files: {
      view: screenPathOf(rule, 'view', { f, d, name: `${comp}.tsx` })!,
      model,
      index: screenPathOf(rule, 'index', { f, d }),
      format: level >= 3 ? screenPathOf(rule, 'format', { f, d }) : null,
    },
    hookFile,
    apiFile,
    hookFrom: (from) => (flat ? fill(settings.queriesImportPath) : importSpec(rule, from, hookFile)),
    apiFrom: (from) => (flat ? fill(settings.apiImportPath) : importSpec(rule, from, apiFile)),
    warnings,
    select: sel,
  };
}

/* ───────────────────────── 인자 · props ───────────────────────── */

/** 목록을 그리는 컴포넌트 이름 — 위에 탭 · 정렬이 있으면 안쪽 컴포넌트({이름}Result)로 나눈다 (불러오는 중 · 오류에도 탭이 남게) */
const innerOf = (c: Ctx) => (c.tabs || c.sort ? { comp: `${c.n.comp}Result`, props: `${c.n.comp}ResultProps`, exp: '' } : { comp: c.n.comp, props: c.n.props, exp: 'export ' });

/** props 인터페이스 · 컴포넌트 인자 */
function propsOf(c: Ctx, call: Call, extra: { name: string; type: string; optional: boolean; doc?: string }[]) {
  const all = [...call.props, ...extra];
  if (!all.length) return { decl: [] as string[], sig: '' };
  const { props, exp } = innerOf(c);
  return {
    decl: [`${exp}interface ${props} {`, ...all.flatMap((p) => [...(p.doc ? [`  /** ${p.doc.replace(/\*\//g, '* /')} */`] : []), `  ${p.name}${p.optional ? '?' : ''}: ${p.type};`]), '}', ''],
    sig: `{ ${all.map((p) => p.name).join(', ')} }: ${props}`,
  };
}

/* ───────────────────────── 공통 조각 ───────────────────────── */

const PAGE_START = (c: Ctx) => c.a.pageStart;
/** 화면 페이지(1부터) ↔ 요청 페이지 */
const shownPage = (c: Ctx) => (PAGE_START(c) === 1 ? 'page' : `page - ${PAGE_START(c)} + 1`);
const goPage = (c: Ctx) => (to: string) => `setPage(${PAGE_START(c) === 1 ? to : `${to} + ${PAGE_START(c) - 1}`})`;

/** 응답의 행 배열 식 */
// 키가 자유로운 객체(Record) 응답은 키 · 값 쌍을 행으로
// 목록 필드가 선택(?)이면 없을 때 빈 배열 · 타입은 NonNullable
const rowsExpr = (c: Ctx, data: string): string => (c.more ? `${data}.pages.flatMap((p) => ${pageRows(c, 'p')})` : pageRows(c, data));
const pageRows = (c: Ctx, data: string) => listRowsExpr(c.a, data);
const rowsType = (c: Ctx, data: string) => listRowType(c.a, data);
/** 전체 개수 · 전체 페이지 수 식 — 선택 필드면 대신 쓸 값 */
/** 페이지 정보 필드 식 — 묶음 객체(pagination 등) 안이면 그 안에서 */
const metaExpr = (c: Ctx, data: string, key: string) => {
  if (!c.a.metaKey) return prop(data, key);
  const box = prop(data, c.a.metaKey);
  const tail = prop('', key);
  return !c.a.metaOptional ? box + tail : tail.startsWith('.') ? `${box}?${tail}` : `${box}?.${tail}`;
};
const totalExpr = (c: Ctx, fallback: string) => {
  const v = metaExpr(c, c.more ? 'data.pages[0]' : 'data', c.a.totalKey!);
  return c.a.totalOptional ? `(${v} ?? ${fallback})` : v;
};

/** 응답 데이터 타입 — 1단계 API 함수의 반환 (훅은 L4+ 에서 select 용 제네릭이라 ReturnType 으로는 unknown) */
const dataType = (c: Ctx) => `Awaited<ReturnType<typeof ${c.level <= 2 ? c.spec.fnName : `${c.spec.apiObj}.${c.spec.fnName}`}>>`;
/** API 함수(L2 이하) · API 객체(L3+) 이름 — 1단계 genApi 와 같은 규칙 */
const apiName = (c: Ctx) => (c.level <= 2 ? c.spec.fnName : c.spec.apiObj);
/** 화면 파일에서 API 객체 타입 가져오기 (L2~3 — L4+ 는 뷰모델 파일이 가져온다) */
const apiTypeImport = (c: Ctx) => [`import type { ${apiName(c)} } from '${c.apiFrom(c.files.view)}';`];

/** 다음 페이지가 있는지 — 응답이 알려 주면 그대로, 아니면 받은 행이 한 페이지를 채웠는지 */
function nextExpr(c: Ctx, rows: string): string {
  const f = c.a.nextFlag;
  if (f) return f.last ? `${metaExpr(c, 'data', f.key)} === false` : metaExpr(c, 'data', f.key);
  const own = c.a.sizeParam ? 'PAGE_SIZE' : String(c.input.pageSize || 20);
  // 서버가 크기를 줄여 줄 수 있으므로 응답의 크기가 먼저
  if (c.a.respSizeKey) return `${rows}.length >= (${metaExpr(c, 'data', c.a.respSizeKey)} || ${own})`;
  return c.a.sizeParam ? `${rows}.length >= PAGE_SIZE` : `${rows}.length > 0`;
}

/** 전체 페이지 수 식 (rows = 받은 행 변수) */
function totalPagesExpr(c: Ctx, rows: string): string {
  if (c.a.openEnd) return `${shownPage(c)} + (${nextExpr(c, rows)} ? 1 : 0)`;
  if (c.a.totalPagesKey) return `Math.max(1, ${metaExpr(c, 'data', c.a.totalPagesKey)}${c.a.totalPagesOptional ? ' ?? 1' : ''})`;
  // 응답의 크기가 비었거나 0 이면 설정한 개수로 (0 으로 나누지 않게)
  if (c.a.respSizeKey) return `Math.max(1, Math.ceil(${totalExpr(c, '0')} / (${metaExpr(c, 'data', c.a.respSizeKey)} || ${c.input.pageSize || 20})))`;
  return `Math.max(1, Math.ceil(${totalExpr(c, '0')} / PAGE_SIZE))`;
}

const ALIGN_RIGHT = new Set(['money', 'number']);
const colMeta = (col: Col) => `${ALIGN_RIGHT.has(col.role) && col.acc.shape.kind === 'prim' && col.acc.shape.t === 'number' ? ", align: 'right'" : ''}${col.role === 'title' ? ', strong: true' : ''}`;

/* 조건 규칙 — L1 · L2 는 화면 파일 안에, L3+ 는 표시 규칙 · 뷰모델 파일에 둔다 */
const conditionDecl = (c: Ctx, exp = '') => [...[...c.rules, ...(c.lock ? [c.lock] : [])].flatMap((r) => blockedDecl(r, exp)), ...(c.notice ? noticeDecl(c.notice, exp) : []), ...(c.errors.length ? errorDecl(c.errors, exp) : [])];
/** 화면 파일이 쓰는 규칙 이름 (L3+ 는 가져온다) */
const conditionNames = (c: Ctx) => [...[...c.rules, ...(c.lock ? [c.lock] : [])].map((r) => blockedName(r.key)), ...(c.notice ? ['statusNotice'] : []), ...(c.errors.length ? ['errorGuide'] : [])];
/** 화면 파일 안에 둘 규칙 */
const localConditions = (c: Ctx) => (c.level <= 2 || !c.files.model ? conditionDecl(c) : []);
/** 막힌 이유 식 — 없으면 null */
const blockedExpr = (r: ActiveRule, base: string) => `${blockedName(r.key)}(${accessExpr(base, r.acc)})`;

/** 조회 오류 화면 */
const errorGuard = (c: Ctx, k: Kit, cond = 'isError'): string[] =>
  c.errors.length
    ? [`  if (${cond}) {`, '    const guide = errorGuide(error);', '    return (', ...ind(k.queryError({ back: hasBack(c.input) }), 6), '    );', '  }']
    : [`  if (${cond})`, '    return (', ...ind(k.queryError(), 6), '    );'];
/** 오류 안내의 "목록으로" 가 부를 props */
const backProp = (c: Ctx) => (hasBack(c.input) ? [{ name: 'onBack', type: '() => void', optional: true, doc: '오류 안내의 "목록으로" — 넘기지 않으면 버튼이 없다' }] : []);

/** 화면 머리 주석 */
const docLines = (c: Ctx, what: string, usage: string) => ['/**', ` * ${c.input.description ? `${c.input.description} — ` : ''}${what}`, ` * 사용: ${usage}`, ' */'];
const usageOf = (c: Ctx, props: { name: string }[]) => `<${c.n.comp}${props.map((p) => ` ${p.name}={…}`).join('')} />`;

/** 값 식 (화면) — L1~2 그대로, L3 역할별 */
function cellLines(c: Ctx, col: Col, base: string, k: Kit, u: Uses): string[] {
  const v = accessExpr(base, col.acc);
  if (isWide(c, col)) return blockExpr(v, col.acc);
  if (c.level <= 2) return [plainExpr(v, col.acc)];
  return richExpr(v, col.acc, col.plan, k, u, c.a.kind === 'detail');
}

/** 안쪽 값까지 그리는 칸 — 이름 아래에 카드 폭 전부를 쓴다 */
const isWide = (c: Ctx, col: Col) => c.full && isNested(col.acc);

/** 괄호로만 감싼 요소는 { } 없이 그대로 */
const bare = (lines: string[]) => (lines[0] === '(' ? lines.slice(1, -1).map((l) => l.slice(2)) : jsxChild(lines));
/** 식 줄 → JSX 자식 */
const jsxChild = (lines: string[]) => (lines.length === 1 ? [`{${lines[0]}}`] : ['{', ...ind(lines, 2), '}']);
/** 식 줄 → 화살표 함수 본문 */
const arrow = (param: string, lines: string[]) => [`(${param}) => ${lines[0]}`, ...lines.slice(1)];

/* ───────────────────────── 표시 규칙 · 뷰모델 · 표기 ───────────────────────── */

const FORMAT_FILE = [
  '/** 숫자 · 날짜 표기 — 여러 화면이 같이 쓴다 (3단계 UI 컴포넌트) */',
  '',
  "/** 천 단위 쉼표 — 비어 있으면 '-' (0 은 0 그대로) */",
  'export function formatNumber(value: number | null | undefined): string {',
  "  return value == null ? '-' : value.toLocaleString('ko-KR');",
  '}',
  '',
  "/** YYYY-MM-DD (withTime 이면 HH:mm 까지) — 비어 있으면 '-', 날짜로 읽지 못하면 받은 글자 그대로 */",
  'export function formatDate(value: string | null | undefined, withTime = false): string {',
  "  if (!value) return '-';",
  '  const d = new Date(value);',
  '  if (Number.isNaN(d.getTime())) return value;',
  "  const p = (n: number) => String(n).padStart(2, '0');",
  '  const day = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;',
  '  return withTime ? `${day} ${p(d.getHours())}:${p(d.getMinutes())}` : day;',
  '}',
];

/** 선택지 맵 · 라벨 / 색 함수 (keyType = 맵 키 타입 — L3 string | number, L4 응답 타입의 선택지) */
function ruleBlock(c: Ctx, u: Uses, keyType: (col: Col) => string | null): string[] {
  const out: string[] = [];
  for (const col of c.cols) {
    const r = ruleNames(col.plan);
    if (!u.rules.has(r.label)) continue;
    const kt = keyType(col);
    const opts = col.plan.options;
    const labelMap = opts.map((o) => `  ${optionKey(o.value)}: ${quote(o.label || String(o.value))},`);
    const toneMap = opts.map((o) => `  ${optionKey(o.value)}: '${o.tone || toneOf(o.value)}',`);
    const arg = kt ?? 'string | number';
    if (kt) {
      out.push(
        `/** ${col.label} — 코드 → 라벨 (응답 타입의 선택지를 빠짐없이: 서버에 새 값이 생기면 1단계 타입이 바뀌어 여기서 컴파일 오류) */`,
        `export const ${r.LABEL} = {`,
        ...labelMap,
        `} satisfies Record<${kt}, string>;`,
        `export const ${r.TONE} = {`,
        ...toneMap,
        `} satisfies Record<${kt}, Tone>;`,
        '',
        `/** ${col.label} 라벨 — 맵에 없는 값(타입보다 먼저 서버에 생긴 코드)은 받은 값 그대로 */`,
        `export const ${r.label} = (value: ${arg}): string => (${r.LABEL} as Record<string, string>)[String(value)] ?? String(value);`,
        `/** ${col.label} 배지 색 — 맵에 없는 값은 회색 */`,
        `export const ${r.tone} = (value: ${arg}): Tone => (${r.TONE} as Record<string, Tone>)[String(value)] ?? 'gray';`,
        '',
      );
    } else {
      out.push(
        `/** ${col.label} — 코드 → 라벨 · 배지 색 */`,
        `const ${r.LABEL}: Record<string, string> = {`,
        ...labelMap,
        '};',
        `const ${r.TONE}: Record<string, Tone> = {`,
        ...toneMap,
        '};',
        '',
        `/** ${col.label} 라벨 — 맵에 없는 값(서버에 새로 생긴 코드)은 받은 값 그대로 보여 화면이 깨지지 않게 */`,
        `export const ${r.label} = (value: ${arg}): string => ${r.LABEL}[String(value)] ?? String(value);`,
        `/** ${col.label} 배지 색 — 맵에 없는 값은 회색 */`,
        `export const ${r.tone} = (value: ${arg}): Tone => ${r.TONE}[String(value)] ?? 'gray';`,
        '',
      );
    }
  }
  return out;
}

const TONE_TYPE = ["/** 배지 색 (sharedUI StatusBadge 의 tone 과 같은 이름) */", "export type Tone = 'blue' | 'gray' | 'amber' | 'red';", ''];

/** 표기 함수를 가져오는 줄 (format 파일이 없는 구조는 표시 규칙 파일 안에 둔다) */
function formatImport(c: Ctx, from: string, u: Uses): string[] {
  if (!u.format.size) return [];
  const names = [...u.format].sort().join(', ');
  const src = c.files.format ? importSpec(c.rule, from, c.files.format) : from === c.files.model ? null : importSpec(c.rule, from, c.files.model!);
  return src ? [`import { ${names} } from '${src}';`] : [];
}

/** L3 표시 규칙 파일 */
function displayFile(c: Ctx, k: Kit, u: Uses): OutputFile {
  const p = c.files.model!;
  const own = !c.files.format && u.format.size ? ['', ...FORMAT_FILE.slice(2)] : [];
  return file(p, [
    `/** ${c.n.comp} 표시 규칙 — 코드 → 라벨 · 배지 색 (화면은 이 함수로만 글자 · 색을 정한다) */`,
    ...formatReexport(c, u),
    '',
    ...TONE_TYPE,
    ...(u.toneClass ? [...k.toneClassDecl(), ''] : []),
    ...ruleBlock(c, u, () => null),
    ...conditionDecl(c, 'export '),
    ...own,
  ]);
}
/** 표기 함수를 표시 규칙 파일에서 함께 내보낸다 (화면은 표시 규칙 파일 하나만 가져온다) */
const formatReexport = (c: Ctx, u: Uses) => (c.files.format && u.format.size ? [`export { ${[...u.format].sort().join(', ')} } from '${importSpec(c.rule, c.files.model!, c.files.format)}';`] : []);

/** L4 뷰모델 파일 */
function viewModelFile(c: Ctx, k: Kit, u: Uses, fields: ViewField[]): OutputFile {
  const p = c.files.model!;
  const own = !c.files.format && u.format.size ? ['', ...FORMAT_FILE.slice(2)] : [];
  const list = c.a.kind === 'list';
  const base = c.n.row;
  return file(p, [
    `/** ${c.n.comp} 뷰모델 — API 값 → 화면 값 (비어 있는 값 · 0 · 모르는 코드는 여기서만 정한다) */`,
    `import type { ${apiName(c)} } from '${c.apiFrom(p)}';`,
    ...formatImport(c, p, u),
    '',
    '/** 응답 데이터 (1단계 API 함수에서 꺼낸 타입 — 응답 타입이 바뀌면 같이 바뀐다) */',
    `export type ${c.n.data} = ${dataType(c)};`,
    ...(list ? ['/** 목록 행 하나 */', `export type ${c.n.row} = ${rowsType(c, c.n.data)};`] : []),
    '',
    ...TONE_TYPE,
    ...(u.toneClass ? [...k.toneClassDecl(), ''] : []),
    ...ruleBlock(c, u, (col) => typePath(base, col.acc, true)),
    ...conditionDecl(c, 'export '),
    `/** 화면 값 — 글자는 이미 표기를 마친 값 */`,
    `export interface ${c.n.view} {`,
    ...fields.map((f) => `  ${f.name}: ${f.type};`),
    '}',
    '',
    `/** ${list ? '행' : '응답'} → 화면 값 (순수 함수 — 화면 없이 검사할 수 있다) */`,
    `export function ${c.n.toView}(src: ${base}): ${c.n.view} {`,
    '  return {',
    ...fields.map((f) => `    ${f.name}: ${f.make},`),
    '  };',
    '}',
    ...own,
  ]);
}

/**
 * L5 뷰모델 경계값 점검 — 비어 있는 값 · 0 · 모르는 코드 · 날짜 아님에서도 toView 가 화면 값을 만드는지.
 * 테스트 도구 없이 도는 함수 하나 (vitest · jest 에서는 expect(check…()).toEqual([])). 원본 예시는 응답 구조(예시 값)에서.
 */
function viewCheckFile(c: Ctx, fields: ViewField[]): OutputFile | null {
  const src = c.a.source;
  if (!src || !c.files.model) return null;
  const p = c.files.model.replace(/\.ts$/, '.check.ts');
  const from = './' + c.files.model.split('/').pop()!.replace(/\.ts$/, '');
  const base = c.n.row;
  const check = `check${c.n.view}`;
  const cases: string[] = [];
  const add = (name: string, path: string[], value: string) => cases.push(`  { name: ${quote(name)}, src: edit(${JSON.stringify(path)}, ${value}) },`);
  c.cols.forEach((col, i) => {
    if (!fields[i]) return;
    const acc = col.acc;
    const path = acc.path.map((x) => x.key);
    const sh = acc.shape;
    const t = sh.kind === 'prim' ? sh.t : null;
    if (acc.nullable) add(`${col.label} 비어 있음`, path, 'null');
    if (col.plan.role === 'status' && col.plan.options.length && (t === 'string' || t === 'number')) add(`${col.label} 모르는 코드`, path, t === 'number' ? '-999' : "'UNKNOWN_CODE'");
    if (t === 'number') add(`${col.label} 0`, path, '0');
    if (t === 'boolean') add(`${col.label} 거짓`, path, 'false');
    if (t === 'string' && col.plan.role === 'date') add(`${col.label} 날짜 아님`, path, "'not-a-date'");
    else if (t === 'string' && !acc.nullable && col.plan.role !== 'status') add(`${col.label} 빈 글자`, path, "''");
  });
  const example = JSON.stringify(exampleFromShape(src), null, 2).split('\n');
  return file(p, [
    `/** ${c.n.comp} 뷰모델 경계값 점검 — 비어 있는 값 · 0 · 모르는 코드 · 날짜 아님에서도 ${c.n.toView} 가 화면 값을 만드는지 */`,
    `import { ${c.n.toView}, type ${base} } from '${from}';`,
    '',
    '/** 원본 예시 (응답 구조의 예시 값) */',
    `const base: ${base} = ${example[0]}`,
    ...example.slice(1).map((l, i, a) => (i === a.length - 1 ? `${l};` : l)),
    '',
    '/** 예시를 복사해 한 값만 바꾼다 (경로 = 필드 키들) */',
    `function edit(path: string[], value: unknown): ${base} {`,
    '  const src = structuredClone(base) as unknown as Record<string, unknown>;',
    '  let o = src;',
    '  for (const k of path.slice(0, -1)) o = (o[k] ??= {}) as Record<string, unknown>;',
    '  o[path[path.length - 1]] = value;',
    `  return src as unknown as ${base};`,
    '}',
    '',
    `export const ${c.n.camel}ViewCases: { name: string; src: ${base} }[] = [`,
    "  { name: '예시 값', src: base },",
    ...cases,
    '];',
    '',
    "const BROKEN = /undefined|NaN|\\[object Object\\]|Invalid Date/;",
    '',
    '/**',
    ` * 모든 경우를 돌려 깨진 화면 값을 모은다 — 빈 배열이면 통과.`,
    ` *   vitest · jest: expect(${check}()).toEqual([])  ·  개발 중: console.table(${check}())`,
    ' */',
    `export function ${check}(): string[] {`,
    '  const fails: string[] = [];',
    `  for (const k of ${c.n.camel}ViewCases) {`,
    '    try {',
    `      const view = ${c.n.toView}(k.src) as unknown as Record<string, unknown>;`,
    '      for (const [key, v] of Object.entries(view)) {',
    "        if (v === undefined) fails.push(`${k.name}: ${key} 가 undefined`);",
    "        else if (typeof v === 'string' && BROKEN.test(v)) fails.push(`${k.name}: ${key} = \"${v}\"`);",
    "        else if (v && typeof v === 'object' && 'label' in v && !(v as { label: unknown }).label) fails.push(`${k.name}: ${key} 의 라벨이 비었습니다`);",
    '      }',
    '    } catch (e) {',
    "      fails.push(`${k.name}: 오류 ${(e as Error).message}`);",
    '    }',
    '  }',
    '  return fails;',
    '}',
  ]);
}

/* ───────────────────────── 목록 ───────────────────────── */

const TABLE = {
  wrap: '<div className="overflow-x-auto rounded-lg border border-gray-200">',
  table: '<table className="w-full text-sm">',
  thead: '<thead className="bg-gray-50 text-left text-xs text-gray-500">',
  tr: 'border-t border-gray-100',
  click: 'cursor-pointer hover:bg-gray-50',
};
const CARD = 'rounded-lg border border-gray-200 bg-white p-3';
const DL = 'grid grid-cols-[minmax(4.5rem,6rem)_1fr] gap-x-3 gap-y-1.5 text-sm md:grid-cols-[minmax(4.5rem,8rem)_1fr]';
const thClass = "`px-3 py-2 font-medium ${c.align === 'right' ? 'text-right' : ''}`";
const tdClass = "`px-3 py-2 ${c.align === 'right' ? 'text-right tabular-nums' : ''} ${c.strong ? 'font-semibold text-gray-900' : 'text-gray-700'}`";

/** 행 key — 선택 필드면 비었을 때 순번 */
const rowKey = (c: Ctx) => (c.a.idKey ? `${prop('row', c.a.idKey)}${c.a.idOptional ? ' ?? index' : ''}` : 'index');
const usesIndex = (c: Ctx) => !c.a.idKey || !!c.a.idOptional;
/** 행 누르기 — 넘길 값이 비어 있을 수 있으면(선택 · null) 있을 때만 상세로 */
const selectClick = (sel: FieldAccess) =>
  sel.nullable
    ? ` onClick={onSelect ? () => { if (${prop('row', sel.key)} != null) onSelect(${prop('row', sel.key)}); } : undefined}`
    : ` onClick={onSelect ? () => onSelect(${prop('row', sel.key)}) : undefined}`;

/** 페이지 상태 + 조건이 바뀌면 첫 페이지로 (3페이지에서 조건을 좁히면 없는 페이지를 부르게 된다) */
/** 받은 목록 안에서 찾기 — 규칙 함수 · 선택지 (컴포넌트 밖) */
function findDecl(c: Ctx, Row: string): string[] {
  if (!c.find) return [];
  const { words, status } = c.find;
  const word = `[${words.map((x) => accessExpr('row', x.acc)).join(', ')}].some((v) => String(v ?? '').toLowerCase().includes(word.trim().toLowerCase()))`;
  const state = status && `(!status || String(${accessExpr('row', status.acc)}) === status)`;
  return [
    ...(status ? [`/** ${status.label} 선택지 ('' = 전체) */`, 'const STATUS_FILTER: { value: string; label: string }[] = [', "  { value: '', label: '전체' },", ...status.plan.options.map((o) => `  { value: ${quote(String(o.value))}, label: ${quote(o.label || String(o.value))} },`), '];', ''] : []),
    '/** 조건에 맞는 행인지 — API 에 검색 파라미터가 없어 전부 받은 목록 안에서 거른다 */',
    `const matches = (row: ${Row}${words.length ? ', word: string' : ''}${status ? ', status: string' : ''}) =>`,
    `  ${[...(words.length ? [word] : []), ...(state ? [state] : [])].join(' &&\n  ')};`,
    '',
  ];
}
const findArgs = (c: Ctx) => [...(c.find!.words.length ? ['findWord'] : []), ...(c.find!.status ? ['findStatus'] : [])];
const found = (c: Ctx, rows: string) => (c.find ? `${rows}.filter((row) => matches(row, ${findArgs(c).join(', ')}))` : rows);
/** 찾는 값 상태 — 바꾸면 첫 페이지로 */
const findState = (c: Ctx): string[] =>
  c.find ? findArgs(c).flatMap((n) => { const set = `set${n[0].toUpperCase()}${n.slice(1)}`; return [`  const [${n}, ${set}] = useState('');`, ...(c.client ? [`  const change${set.slice(3)} = (v: string) => {`, `    ${set}(v);`, '    setPage(1);', '  };'] : [])]; }) : [];
const findBar = (c: Ctx, k: Kit): string[] => {
  if (!c.find) return [];
  const to = (n: string) => `${c.client ? 'change' : 'set'}${n}`;
  return ['<div className="flex flex-wrap items-end gap-3">', ...(c.find.words.length ? ind(k.input('검색어', 'text', 'findWord', `${to('FindWord')}(e.target.value)`), 2) : []), ...(c.find.status ? ind(k.sortSelect('STATUS_FILTER', 'findStatus', to('FindStatus'), c.find.status.label.replace(/["<>{}]/g, '') || '상태'), 2) : []), '</div>'];
};

function pageState(c: Ctx, call: Call): string[] {
  if (!call.page && !c.client) return [];
  const start = c.client ? 1 : PAGE_START(c);
  const deps = call.props.map((p) => p.name);
  return [
    `  const [page, setPage] = useState(${start});`,
    ...(deps.length
      ? [
          '  // 조회 조건이 바뀌면 첫 페이지로',
          `  const conditions = JSON.stringify([${deps.join(', ')}]);`,
          '  const [prevConditions, setPrevConditions] = useState(conditions);',
          '  if (conditions !== prevConditions) {',
          '    setPrevConditions(conditions);',
          `    setPage(${start});`,
          '  }',
        ]
      : []),
  ];
}

const ownNames = (c: Ctx) => [c.tabs, c.sort].flatMap((x) => (x ? [x.row.name, ...(x.dir ? [x.dir.param.name] : [])] : []));

/** 전부 받은 목록을 화면에서 나누는 줄 — 그릴 행은 pageRows */
const clientRows = (c: Ctx, rows: string) =>
  c.client
    ? [
        `  const totalPages = Math.max(1, Math.ceil(${rows}.length / PAGE_SIZE));`,
        '  // 행이 줄어 지금 페이지가 없어지면 마지막 페이지로',
        '  const current = Math.min(page, totalPages);',
        `  const pageRows = ${rows}.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);`,
      ]
    : [];
/** 목록 아래 페이지 번호 — 화면에서 나누는 목록은 두 페이지부터 */
const pageNav = (c: Ctx, call: Call, k: Kit) =>
  c.client ? ['{totalPages > 1 && (', ...ind(k.pagination('current', 'totalPages', (to) => `setPage(${to})`), 2), ')}'] : call.page ? k.pagination(shownPage(c), 'totalPages', goPage(c), c.a.openEnd) : [];
/** PAGE_SIZE 상수가 필요한지 */
const needsSize = (c: Ctx, call: Call) => !!c.a.sizeParam || c.client || (!!c.a.manualSize && call.page);
const pageSizeDoc = (c: Ctx) => (c.client ? '한 페이지에 보일 개수 — API 가 전부 돌려주는 목록을 화면에서 나눈다' : c.a.manualSize ? '서버가 한 페이지에 주는 개수 — 전체 페이지 수 계산에만 쓴다 (요청에는 보내지 않음)' : `한 페이지 개수 (요청의 ${c.a.sizeParam!.name})`);

/** 탭 · 정렬을 가진 바깥 컴포넌트 (없으면 빈 배열) — 고른 값을 안쪽 목록의 조회 조건으로 넘긴다 */
function controlsShell(c: Ctx, call: Call, k: Kit, doc: string[]): string[] {
  if (!c.tabs && !c.sort) return [];
  const inner = innerOf(c);
  const L4 = c.level >= 4;
  const own = ownNames(c);
  const pub = screenProps(c, ownNames(c), call);
  const hasProps = pub.length > 0 || !!c.select;
  // 고른 값을 담아 넘기는 객체 — L4+ 는 params, L3 이하는 본문(JSON) 조회일 때만 body
  const boxed = (nm: string) => L4 || inBody(c.spec, nm);
  /** 선택지를 값 그대로의 타입으로 — 본문 타입에는 'ASC' | 'DESC' 같은 선택지가 그대로 있다 */
  const typed = L4 || own.some((nm) => inBody(c.spec, nm));
  const box = L4 ? 'params' : 'body';
  const hasParams = pub.some((p) => p.name === box);
  const lit = (row: ParamRow, v: string) => (row.type.startsWith('number') ? String(Number(v)) : quote(v));
  const list = (name: string, x: Control, all: boolean) => {
    const t = x.row.type.startsWith('number') ? 'number' : 'string';
    return [
      `const ${name}${typed ? '' : `: { value: ${t}${all ? ' | undefined' : ''}; label: string }[]`} = [`,
      ...(all ? [`  { value: undefined, label: '전체' },`] : []),
      ...x.options.map((o) => `  { value: ${lit(x.row, o.value)}, label: ${quote(o.label.trim() || o.value)} },`),
      `]${typed ? ' as const' : ''};`,
    ];
  };
  const state = (v: string, set: string, name: string, type: string) => `  const [${v}, ${set}] = useState${typed ? `<${type}>` : ''}(${name}[0].value);`;
  /** 배열 파라미터(여러 개)는 고른 값 하나를 배열로 */
  const value = (x: Control, v: string) => (x.row.type.endsWith('[]') ? (x.row.required ? `[${v}]` : `${v} === undefined ? undefined : [${v}]`) : v);
  const dir = c.sort?.dir;
  const picked: (readonly [string, string])[] = [
    ...(c.tabs ? [[c.tabs.row.name, value(c.tabs, 'tab')] as const] : []),
    ...(c.sort ? [[c.sort.row.name, dir ? 'sort.by' : value(c.sort, 'sortBy')] as const] : []),
    ...(dir ? [[dir.param.name, 'sort.dir'] as const] : []),
  ];
  /** 필드 · 방향을 따로 보내는 정렬 선택지 — 고른 값(value)은 둘을 합친 이름 */
  const sortPairs = (x: Control) => [
    `const SORTS${typed ? '' : `: { value: string; label: string; by: ${x.row.type.startsWith('number') ? 'number' : 'string'}; dir: string }[]`} = [`,
    ...x.options.map((o) => `  { value: ${quote(`${o.value}-${o.dir || x.dir!.asc}`)}, label: ${quote(o.label.trim() || o.value)}, by: ${lit(x.row, o.value)}, dir: ${quote(o.dir || x.dir!.asc)} },`),
    `]${typed ? ' as const' : ''};`,
  ];
  const [inside, direct] = [picked.filter(([n]) => boxed(n)), picked.filter(([n]) => !boxed(n))];
  const pass = `${direct.map(([n, v]) => ` ${n}={${v}}`).join('')}${inside.length ? ` ${box}={{ ${[...(hasParams ? [`...props.${box}`] : []), ...inside.map(([n, v]) => `${prop('', n).startsWith('[') ? quote(n) : n}: ${v}`)].join(', ')} }}` : ''}`;
  const omit = `Omit<${inner.props}, ${[...direct.map(([n]) => n), ...(inside.length ? [box] : [])].map(quote).join(' | ')}>`;
  return [
    ...(c.tabs ? [`/** 탭 — 고른 값을 ${c.tabs.row.name} 로 보낸다${c.tabs.row.required ? '' : " ('전체' 는 조건 없음)"} */`, ...list('TABS', c.tabs, !c.tabs.row.required), ''] : []),
    ...(c.sort ? [`/** 정렬 — 서버에 ${dir ? `${c.sort.row.name}(필드) · ${dir.param.name}(방향)` : c.sort.row.name} 로 보낸다 (첫째가 처음 값) */`, ...(dir ? sortPairs(c.sort) : list('SORTS', c.sort, false)), ''] : []),
    ...(typed ? [...(c.tabs ? [`type TabValue = (typeof TABS)[number]['value'];`] : []), ...(c.sort ? [`type SortValue = (typeof SORTS)[number]['value'];`] : []), ''] : []),
    ...(hasProps ? [`export type ${c.n.props} = ${omit}${inside.length && hasParams ? ` & { ${box}: Omit<${inner.props}['${box}'], ${inside.map(([n]) => quote(n)).join(' | ')}> }` : ''};`, ''] : []),
    ...doc,
    `export function ${c.n.comp}(${hasProps ? `props: ${c.n.props}` : ''}) {`,
    ...(c.tabs ? [state('tab', 'setTab', 'TABS', 'TabValue')] : []),
    ...(c.sort ? [state('sortBy', 'setSortBy', 'SORTS', 'SortValue')] : []),
    ...(dir ? ['  const sort = SORTS.find((o) => o.value === sortBy) ?? SORTS[0];'] : []),
    '  return (',
    '    <section className="flex flex-col gap-3">',
    ...(c.tabs ? ind(k.tabs('TABS', 'tab', 'setTab'), 6) : []),
    ...(c.sort ? ind(k.sortSelect('SORTS', 'sortBy', 'setSortBy'), 6) : []),
    `      <${inner.comp}${hasProps ? ' {...props}' : ''}${pass} />`,
    '    </section>',
    '  );',
    '}',
    '',
  ];
}

/* 체크박스 · 일괄 처리 — 고른 값은 목록이 갖고, 요청 · 확인 창은 BulkBar (bulkBar.ts) */
const idOf = (c: Ctx) => prop('row', c.a.idKey!);
const idField = (c: Ctx) => c.a.fields.find((f) => f.key === c.a.idKey)!;
const bulkDecl = (c: Ctx, k: Kit, Row: string) => (c.bulk ? bulkBar(c.bulk, k, typePath(Row, idField(c), true), c.input.columns) : []);
const bulkState = (c: Ctx) => (c.bulk ? ['  const [selected, setSelected] = useState<Id[]>([]);'] : []);
/** 화면에 있는 행만 고른 것으로 친다 — 다른 페이지 · 지난 조건에서 체크한 행이 보이지 않는 채로 처리되지 않게 */
const bulkPicked = (c: Ctx, call: Call, rows: string) => {
  if (!c.bulk) return [];
  const id = idOf(c);
  const locked = c.lock && blockedExpr(c.lock, 'row');
  return [
    ...(locked ? ['  // 막힌 행은 고를 수 없다 (모두 선택에서도 빠진다)'] : []),
    `  const ids = ${rows}.${idField(c).nullable ? `flatMap((row) => (${id} == null${locked ? ` || ${locked}` : ''} ? [] : [${id}]))` : `${locked ? `filter((row) => !${locked}).` : ''}map((row) => ${id})`};`,
    ...(locked && !c.lock!.hide ? [`  const lockedReason = ${rows}.map((row) => ${locked}).find((x) => x !== null);`] : []),
    '  // 화면에 있는 행만 (다른 페이지에서 체크한 행이 보이지 않는 채로 처리되지 않게)',
    '  const picked = ids.filter((id) => selected.includes(id));',
    '  const toggle = (id: Id, on: boolean) => setSelected(on ? [...picked, id] : picked.filter((x) => x !== id));',
    ...(call.page ? ['  // 마지막 페이지를 모두 지웠으면 남은 마지막 페이지로', `  if (${shownPage(c)} > totalPages) ${goPage(c)('totalPages')};`] : []),
  ];
};
const checkAll = (c: Ctx, k: Kit, text?: string) => k.rowCheck({ aria: '"모두 선택"', checked: 'ids.length > 0 && picked.length === ids.length', onChange: '(e) => setSelected(e.target.checked ? ids : [])', disabled: c.lock ? '!ids.length' : undefined, text });
const checkRow = (c: Ctx, k: Kit) => {
  const id = idOf(c);
  const maybe = idField(c).nullable;
  const locked = c.lock && !c.lock.hide ? blockedExpr(c.lock, 'row') : null;
  return k.rowCheck({
    aria: `${locked ? `${locked} ?? ` : ''}\`\${${id}} 선택\``,
    checked: `${maybe ? `${id} != null && ` : ''}picked.includes(${id})`,
    onChange: maybe ? `(e) => { if (${id} != null) toggle(${id}, e.target.checked); }` : `(e) => toggle(${id}, e.target.checked)`,
    disabled: [...(maybe ? [`${id} == null`] : []), ...(locked ? [`${locked} !== null`] : [])].join(' || ') || undefined,
  });
};
/** 막힌 행의 체크박스를 숨긴다 */
const hideLocked = (c: Ctx, lines: string[]) => (c.lock?.hide ? [`{!${blockedExpr(c.lock, 'row')} && (`, ...ind(lines, 2), ')}'] : lines);
/** 체크 칸을 눌러도 행 누르기(상세)로 가지 않게 */
const STOP = (c: Ctx) => (c.select ? ' onClick={(e) => e.stopPropagation()}' : '');
const checkTh = (c: Ctx, k: Kit) => (c.bulk ? ['<th scope="col" className="w-10 px-3 py-2">', ...ind(checkAll(c, k), 2), '</th>'] : []);
const checkTd = (c: Ctx, k: Kit) => (c.bulk ? [`<td className="w-10 px-3 py-2"${STOP(c)}>`, ...ind(hideLocked(c, checkRow(c, k)), 2), '</td>'] : []);
const checkCard = (c: Ctx, k: Kit) => (c.bulk ? hideLocked(c, [`<div className="mb-2 flex w-fit"${STOP(c)}>`, ...ind(checkRow(c, k), 2), '</div>']) : []);
/** 목록 위 한 줄 — cards: 표 머리가 없는 카드는 "모두 선택" 도 여기에 (always = 늘, mobile = 모바일만) */
const bulkRow = (c: Ctx, k: Kit, cards: 'always' | 'mobile' | null) =>
  c.bulk
    ? [
        '<div className="flex min-h-9 flex-wrap items-center gap-3">',
        ...(cards === 'mobile' ? ['  <div className="md:hidden">', ...ind(checkAll(c, k, '모두 선택'), 4), '  </div>'] : cards ? ind(checkAll(c, k, '모두 선택'), 2) : []),
        '  <BulkBar',
        '    ids={picked}',
        '    onDone={(failed) => {',
        '      setSelected(failed);',
        '      refetch();',
        '    }}',
        '  />',
        ...(c.lock && !c.lock.hide ? ['  {lockedReason && <p className="w-full text-xs text-gray-500">{lockedReason}</p>}'] : []),
        '</div>',
      ]
    : [];
/** 1단계 import 줄 — 같은 파일에서 오면 한 줄로 */
const withBulkImport = (c: Ctx, name: string, from: string) => {
  const [n, f] = c.bulk ? bulkImport(c.bulk, c.files.view) : [name, from];
  return f === from ? [`import { ${[...new Set([name, n])].join(', ')} } from '${from}';`] : [`import { ${name} } from '${from}';`, `import { ${n} } from '${f}';`];
};

/** L1 — 한 파일, 열을 그대로 펼친다 */
function listL1(c: Ctx): OutputFile[] {
  const k = kitOf(c.kitKind === 'tailwind' ? 'tailwind' : 'sharedui');
  const u = newUses();
  const call = callOf(c);
  const s = c.spec;
  const sel = c.select;
  const rowT = `Awaited<ReturnType<typeof ${s.fnName}>>`;
  const extra = sel ? [{ name: 'onSelect', type: `(${sel.key}: ${typePath('Row', sel, true)}) => void`, optional: true, doc: `행을 눌렀을 때 — 상세(${c.input.detail!.fnName})로 ${sel.key} 를 넘긴다` }] : [];
  const pr = propsOf(c, call, extra);
  const key = rowKey(c);
  const click = sel ? selectClick(sel) : '';
  const total = c.a.totalKey && !c.find ? `총 {${totalExpr(c, 'rows.length')}}건` : '{rows.length}건';
  const body =
    c.shape === 'table'
      ? [
          TABLE.wrap,
          `  ${TABLE.table}`,
          `    ${TABLE.thead}`,
          '      <tr>',
          ...ind(checkTh(c, k), 8),
          ...c.cols.map((col) => `        <th scope="col" className="px-3 py-2 font-medium">${jsxText(col.label)}</th>`),
          '      </tr>',
          '    </thead>',
          '    <tbody>',
          `      {${c.client ? 'pageRows' : 'rows'}.map((row${usesIndex(c) ? ', index' : ''}) => (`,
          `        <tr key={${key}} className="${TABLE.tr}${sel ? ` ${TABLE.click}` : ''}"${click}>`,
          ...ind(checkTd(c, k), 10),
          ...c.cols.map((col) => `          <td className="px-3 py-2">{${cellLines(c, col, 'row', k, u)[0]}}</td>`),
          '        </tr>',
          '      ))}',
          '    </tbody>',
          '  </table>',
          '</div>',
        ]
      : [
          '<ul className="flex flex-col gap-2">',
          `  {${c.client ? 'pageRows' : 'rows'}.map((row${usesIndex(c) ? ', index' : ''}) => (`,
          `    <li key={${key}} className="${CARD}${sel ? ` ${TABLE.click}` : ''}"${click}>`,
          ...ind(checkCard(c, k), 6),
          `      <dl className="${DL}">`,
          ...c.cols.flatMap((col) => isWide(c, col) ? [`        <dt className="col-span-2 text-gray-500">${jsxText(col.label)}</dt>`, '        <dd className="col-span-2 min-w-0 break-words text-gray-900">', ...ind(bare(cellLines(c, col, 'row', k, u)), 10), '        </dd>'] : [`        <dt className="text-gray-500">${jsxText(col.label)}</dt>`, `        <dd className="min-w-0 break-words text-gray-900">{${cellLines(c, col, 'row', k, u)[0]}}</dd>`]),
          '      </dl>',
          '    </li>',
          '  ))}',
          '</ul>',
        ];
  const doc = docLines(c, `목록 화면 (${c.shape === 'table' ? '표' : '카드'}${controlDoc(c)})`, usageOf(c, [...screenProps(c, ownNames(c), call), ...extra]));
  const shell = controlsShell(c, call, k, doc);
  const bulkLines = bulkDecl(c, k, 'Row');
  const qk = screenKey(s, call.args);
  const code = [
    ...(call.page || c.client || c.find || c.tabs || c.sort || c.bulk ? ["import { useState } from 'react';"] : []),
    "import { useQuery } from '@tanstack/react-query';",
    ...withBulkImport(c, s.fnName, c.apiFrom(c.files.view)),
    '@@SHARED@@',
    '',
    ...(sel || c.bulk || c.find ? [`type Row = ${rowsType(c, rowT)};`, ''] : []),
    ...(needsSize(c, call) ? [...(c.client || c.a.manualSize ? [`/** ${pageSizeDoc(c)} */`] : []), `const PAGE_SIZE = ${c.input.pageSize || 20};`, ''] : []),
    ...localConditions(c),
    ...findDecl(c, 'Row'),
    ...bulkLines,
    ...pr.decl,
    ...shell,
    ...(shell.length ? ['/** 고른 조건의 목록 — 로딩 · 오류 · 표시 */'] : doc),
    `${innerOf(c).exp}function ${innerOf(c).comp}(${pr.sig}) {`,
    ...pageState(c, call),
    ...findState(c),
    ...bulkState(c),
    `  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ${qk}, queryFn: () => ${s.fnName}(${call.args.join(', ')})${call.gate ? `, enabled: !!${call.gate}` : ''}${inlineQueryOptions(s)} });`,
    '',
    `  if (isLoading) return ${k.loading()};`,
    ...errorGuard(c, k),
    `  if (data === undefined) return ${k.message('아직 불러온 데이터가 없습니다.')};`,
    '',
    `  const rows = ${found(c, rowsExpr(c, 'data'))};`,
    ...(call.page ? [...(c.a.openEnd ? ['  // 전체 개수가 없는 응답 — 다음 페이지가 있을 때만 한 쪽 더 연다'] : []), `  const totalPages = ${totalPagesExpr(c, 'rows')};`] : []),
    ...clientRows(c, 'rows'),
    ...bulkPicked(c, call, c.client ? 'pageRows' : 'rows'),
    '  return (',
    '    <section className="flex flex-col gap-3">',
    ...ind(findBar(c, k), 6),
    `      ${k.count(total)}`,
    ...ind(bulkRow(c, k, c.shape === 'cards' ? 'always' : null), 6),
    '      {rows.length === 0 ? (',
    `        ${k.message(c.find ? '조건에 맞는 항목이 없습니다.' : '데이터가 없습니다.')}`,
    '      ) : (',
    ...ind(body, 8),
    '      )}',
    ...ind(pageNav(c, call, k), 6),
    '    </section>',
    '  );',
    '}',
  ];
  return [fixSharedImports(c, k, c.files.view, code)];
}

/** 화면 머리 주석에 붙는 말 */
const controlDoc = (c: Ctx) => `${c.tabs ? ' · 탭' : ''}${c.sort ? ' · 서버 정렬' : ''}${c.bulk ? ` · 체크박스 · ${c.bulk.label}` : ''}`;

const sharedUiImportsFor = (c: Ctx, k: Kit) => (k.flavor === 'sharedui' ? sharedUiImports(k.used, c.settings.sharedUiPath) : []);

/** L2+ — 1단계 훅 + 열 정의 (L3 표시 규칙, L4 뷰모델, L5 정렬 · 모바일 카드) */
function listL2(c: Ctx): OutputFile[] {
  const k = kitOf(c.kitKind === 'tailwind' ? 'tailwind' : 'sharedui');
  const u = newUses();
  const call = callOf(c);
  const s = c.spec;
  const L4 = c.level >= 4;
  const L5 = c.level >= 5;
  // 받은 행 안에서의 열 정렬 — 서버 정렬이 있으면 둘이 어긋나므로 두지 않는다
  const colSort = L5 && !c.sort;
  const sel = c.select;
  const Row = L4 ? c.n.row : 'Row';
  const arg = L4 ? 'view' : 'row';
  const argType = L4 ? c.n.view : 'Row';
  const extra = sel ? [{ name: 'onSelect', type: `(${sel.key}: ${typePath(Row, sel, true)}) => void`, optional: true, doc: `행을 눌렀을 때 — 상세(${c.input.detail!.fnName})로 ${sel.key} 를 넘긴다` }] : [];
  const pr = propsOf(c, call, extra);

  // 열 정의 — 화면 값 식은 레벨별 (L4 는 뷰모델 값에서)
  const vfields: ViewField[] = L4 ? c.cols.map((col) => viewField(col.acc, isWide(c, col) ? { ...col.plan, role: 'object' } : col.plan, Row, u, isWide(c, col))) : [];
  const colDefs = c.cols.flatMap((col, i) => {
    const lines = L4 ? vfields[i].render(`view.${vfields[i].name}`, k, u, false) : cellLines(c, col, 'row', k, u);
    const sortable = colSort && col.acc.shape.kind === 'prim' && col.acc.shape.t !== 'boolean' && ['title', 'text', 'money', 'number', 'date', 'id', 'status'].includes(col.role);
    const render = arrow(arg, lines);
    const doc = c.level >= 3 ? [`  // ${col.key} — ${roleDoc(col)}`] : [];
    const head = `  { key: ${quote(col.key)}, label: ${quote(col.label)}${colMeta(col)}${isWide(c, col) ? ', wide: true' : ''}${sortable ? `, sortValue: (row) => ${accessExpr('row', col.acc)}` : ''}, render: `;
    return render.length === 1 ? [...doc, `${head}${render[0]} },`] : [...doc, `${head}${render[0]}`, ...ind(render.slice(1), 2), '  },'];
  });

  const modelFile = c.files.model;
  const modelSpec = modelFile ? importSpec(c.rule, c.files.view, modelFile) : '';
  const fromModel: string[] = [];
  if (L4) fromModel.push(`type ${c.n.row}`, `type ${c.n.view}`, c.n.toView);
  const key = rowKey(c);
  const click = sel ? selectClick(sel) : '';
  const rowsVar = colSort ? 'sorted' : 'rows';
  /** 그릴 행 */
  const drawVar = c.client ? 'pageRows' : rowsVar;
  const viewLine = L4 ? [`const view = ${c.n.toView}(row);`] : [];
  const each = (open: string[], close: string[]) =>
    viewLine.length
      ? [`{${drawVar}.map((row${usesIndex(c) ? ', index' : ''}) => {`, ...ind(viewLine, 2), '  return (', ...ind(open, 4), ...ind(close, 4), '  );', '})}']
      : [`{${drawVar}.map((row${usesIndex(c) ? ', index' : ''}) => (`, ...ind(open, 2), ...ind(close, 2), '))}'];
  const th = colSort
    ? [
        '{columns.map((c) => (',
        `  <th key={c.key} scope="col" className={${thClass}} aria-sort={sort?.key === c.key ? (sort.desc ? 'descending' : 'ascending') : undefined}>`,
        '    {c.sortValue ? (',
        '      <button type="button" className="inline-flex items-center gap-1 hover:text-gray-900" onClick={() => toggleSort(c.key)}>',
        "        {c.label}",
        "        <span aria-hidden>{sort?.key === c.key ? (sort.desc ? '▼' : '▲') : '↕'}</span>",
        '      </button>',
        '    ) : (',
        '      c.label',
        '    )}',
        '  </th>',
        '))}',
      ]
    : ['{columns.map((c) => (', `  <th key={c.key} scope="col" className={${thClass}}>`, '    {c.label}', '  </th>', '))}'];
  const table = [
    TABLE.wrap,
    `  ${TABLE.table}`,
    `    ${TABLE.thead}`,
    '      <tr>',
    ...ind(checkTh(c, k), 8),
    ...ind(th, 8),
    '      </tr>',
    '    </thead>',
    '    <tbody>',
    ...ind(
      each(
        [`<tr key={${key}} className="${TABLE.tr}${sel ? ` ${TABLE.click}` : ''}"${click}>`, ...ind(checkTd(c, k), 2), '  {columns.map((c) => (', `    <td key={c.key} className={${tdClass}}>`, `      {c.render(${arg})}`, '    </td>', '  ))}'],
        ['</tr>'],
      ),
      6,
    ),
    '    </tbody>',
    '  </table>',
    '</div>',
  ];
  const cards = (cls: string) => [
    `<ul className="${cls}">`,
    ...ind(
      each(
        [
          `<li key={${key}} className="${CARD}${sel ? ` ${TABLE.click}` : ''}"${click}>`,
          ...ind(checkCard(c, k), 2),
          `  <dl className="${DL}">`,
          '    {columns.map((c) => (',
          '      <Fragment key={c.key}>',
          ...(c.full
            ? ["        <dt className={`text-gray-500 ${c.wide ? 'col-span-2' : ''}`}>{c.label}</dt>", `        <dd className={\`min-w-0 break-words text-gray-900 \${c.wide ? 'col-span-2' : ''}\`}>{c.render(${arg})}</dd>`]
            : ['        <dt className="text-gray-500">{c.label}</dt>', `        <dd className="min-w-0 break-words text-gray-900">{c.render(${arg})}</dd>`]),
          '      </Fragment>',
          '    ))}',
          '  </dl>',
        ],
        ['</li>'],
      ),
      2,
    ),
    '</ul>',
  ];
  const body = c.shape === 'cards' ? cards('flex flex-col gap-2') : L5 ? ['<div className="hidden md:block">', ...ind(table, 2), '</div>', ...cards('flex flex-col gap-2 md:hidden')] : table;
  const useCards = c.shape === 'cards' || L5;

  const total = c.a.totalKey && !c.find ? `총 {${totalExpr(c, `${rowsVar}.length`)}}건` : `{${rowsVar}.length}건`;
  const multi = (L5 && c.shape === 'table') || c.more;
  const screen = [
    `  const { data, isLoading, isError, error, refetch${c.more ? `, fetchNextPage, hasNextPage, isFetchingNextPage${c.autoMore ? ', isFetching' : ''}` : ''} } = ${c.hook}(${call.args.join(', ')});`,
    ...(colSort ? [`  const sorted = useMemo(() => sortRows(data ? ${found(c, rowsExpr(c, 'data'))} : [], sort), [data, sort${c.find ? `, ${findArgs(c).join(', ')}` : ''}]);`] : []),
    '',
    `  if (isLoading) return ${k.loading()};`,
    // 더 보기가 실패해도 이미 받은 목록은 남긴다
    ...errorGuard(c, k, c.more ? 'isError && !data' : 'isError'),
    `  if (data === undefined) return ${k.message('아직 불러온 데이터가 없습니다 (조회 조건이 비었거나 요청 전).')};`,
    '',
    ...(colSort ? [] : [`  const rows = ${found(c, rowsExpr(c, 'data'))};`]),
    ...(call.page ? [...(c.a.openEnd ? ['  // 전체 개수가 없는 응답 — 다음 페이지가 있을 때만 한 쪽 더 연다'] : []), `  const totalPages = ${totalPagesExpr(c, rowsVar)};`] : []),
    ...clientRows(c, rowsVar),
    ...bulkPicked(c, call, drawVar),
    '  return (',
    '    <section className="flex flex-col gap-3">',
    ...ind(findBar(c, k), 6),
    `      ${k.count(total)}`,
    ...ind(bulkRow(c, k, c.shape === 'cards' ? 'always' : L5 ? 'mobile' : null), 6),
    `      {${rowsVar}.length === 0 ? (`,
    `        ${k.message(c.find ? '조건에 맞는 항목이 없습니다.' : '데이터가 없습니다.')}`,
    '      ) : (',
    ...(multi ? ['        <>', ...ind([...body, ...(c.more ? ['{isError && <p role="alert" className="text-center text-sm text-red-600">더 불러오지 못했습니다. ({error.message})</p>}', ...(c.autoMore ? [AUTO_MORE] : []), ...k.more()] : [])], 10), '        </>'] : ind(body, 8)),
    '      )}',
    ...ind(pageNav(c, call, k), 6),
    '    </section>',
    '  );',
  ];

  // 쓴 표시 규칙 이름 (L3) — 화면을 다 만든 뒤에 모은다
  if (c.level === 3) {
    for (const r of [...u.rules].sort()) fromModel.push(r);
    if (u.format.size) fromModel.push(...[...u.format].sort());
  }
  if (u.toneClass) fromModel.push('TONE_CLASS');
  if (c.level >= 3) fromModel.push(...conditionNames(c));
  const reactNames = [...(useCards ? ['Fragment'] : []), 'type ReactNode', ...(call.page || c.client || c.find || colSort || c.tabs || c.sort || c.bulk ? ['useState'] : []), ...(colSort ? ['useMemo'] : []), ...(c.autoMore ? ['useEffect', 'useRef'] : [])];
  const doc = docLines(c, `목록 화면 (${c.shape === 'table' ? (L5 ? '표 · 모바일은 카드' : '표') : '카드'} · 로딩 · 오류 · 빈 화면${call.page || c.client ? ' · 페이지 번호' : ''}${c.more ? (c.autoMore ? ' · 자동 더 보기' : ' · 더 보기') : ''}${controlDoc(c)}${colSort ? ' · 정렬' : ''})`, usageOf(c, [...screenProps(c, ownNames(c), call), ...extra]));
  const shell = controlsShell(c, call, k, doc);
  const bulkLines = bulkDecl(c, k, Row);
  const sortBlock = colSort
    ? [
        '/** 정렬 — 열을 누를 때마다 오름 → 내림 → 끄기 (받은 페이지 안에서만) */',
        'type Sort = { key: string; desc: boolean } | null;',
        '',
        `function sortRows(rows: ${Row}[], sort: Sort): ${Row}[] {`,
        '  const get = sort && columns.find((c) => c.key === sort.key)?.sortValue;',
        '  if (!sort || !get) return rows;',
        '  return [...rows].sort((a, b) => {',
        '    const x = get(a);',
        '    const y = get(b);',
        '    // 빈 값은 늘 뒤로',
        '    if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1;',
        '    const r = x < y ? -1 : x > y ? 1 : 0;',
        '    return sort.desc ? -r : r;',
        '  });',
        '}',
        '',
      ]
    : [];
  const code = [
    `import { ${reactNames.join(', ')} } from 'react';`,
    ...withBulkImport(c, c.hook, c.hookFrom(c.files.view)),
    ...(L4 ? [] : apiTypeImport(c)),
    ...(fromModel.length ? [`import { ${fromModel.join(', ')} } from '${modelSpec}';`] : []),
    '@@SHARED@@',
    '',
    ...(L4 ? [] : [`type Data = ${dataType(c)};`, `type Row = ${rowsType(c, 'Data')};`, '']),
    ...(needsSize(c, call) ? [`/** ${pageSizeDoc(c)} */`, `const PAGE_SIZE = ${c.input.pageSize || 20};`, ''] : []),
    '/** 표 · 카드 열 — 순서 · 라벨 · 값 (열을 바꿀 때는 여기만) */',
    'interface Column {',
    '  key: string;',
    '  label: string;',
    "  align?: 'right';",
    '  strong?: boolean;',
    ...(c.full ? ['  /** 객체 · 하위 목록 — 이름 아래에 카드 폭 전부로 */', '  wide?: boolean;'] : []),
    ...(colSort ? [`  /** 정렬에 쓸 값 (없으면 정렬하지 않는 열) */`, `  sortValue?: (row: ${Row}) => string | number | null | undefined;`] : []),
    `  render: (${arg}: ${argType}) => ReactNode;`,
    '}',
    '',
    'const columns: Column[] = [',
    ...colDefs,
    '];',
    '',
    ...sortBlock,
    ...(c.autoMore ? [...autoMoreDecl(), ''] : []),
    ...localConditions(c),
    ...findDecl(c, Row),
    ...bulkLines,
    ...pr.decl,
    ...shell,
    ...(shell.length ? ['/** 고른 조건의 목록 — 로딩 · 오류 · 빈 화면 · 표시 */'] : doc),
    `${innerOf(c).exp}function ${innerOf(c).comp}(${pr.sig}) {`,
    ...pageState(c, call),
    ...findState(c),
    ...bulkState(c),
    ...(colSort ? ['  const [sort, setSort] = useState<Sort>(null);', '  const toggleSort = (key: string) => setSort((s) => (s?.key !== key ? { key, desc: false } : s.desc ? null : { key, desc: true }));'] : []),
    ...screen,
    '}',
  ];
  // 행 타입은 정렬 · 찾기 · 행 누르기가 있을 때만 쓴다
  const at = L4 ? code.findIndex((l) => l.startsWith(`import { type ${Row},`)) : -1;
  if (at >= 0 && !code.some((l, i) => i !== at && new RegExp(`\\b${Row}\\b`).test(l))) code[at] = code[at].replace(`type ${Row}, `, '');
  const out = [fixSharedImports(c, k, c.files.view, code)];
  if (c.level === 3 && modelFile) out.push(displayFile(c, k, u));
  if (L4 && modelFile) out.push(viewModelFile(c, k, u, vfields));
  const chk = c.level >= 5 && modelFile ? viewCheckFile(c, vfields) : null;
  if (chk) out.push(chk);
  return out;
}

/** 열 주석 — 역할 · 설명 */
function roleDoc(col: Col): string {
  const desc = col.acc.desc?.replace(/\s+/g, ' ').trim();
  const role: Record<string, string> = { money: '금액 (천 단위 쉼표)', number: '숫자 (천 단위 쉼표)', date: '날짜', status: col.plan.options.length ? `상태 배지 (선택지 ${col.plan.options.length}개)` : '상태 배지 (값 그대로)', image: '이미지', link: '링크', email: '메일', phone: '전화', flag: '예 / 아니오', title: '제목', id: '식별자', longText: '긴 글', text: '글자', object: '묶음', list: '하위 목록' };
  const yn = col.role === 'text' && col.acc.shape.kind === 'prim' && col.acc.shape.t === 'boolean';
  return `${yn ? 'Y / N' : (role[col.role] ?? col.role)}${desc ? ` · ${desc}` : ''}`;
}

/* ───────────────────────── 상세 ───────────────────────── */

const DD = 'min-w-0 whitespace-pre-line break-words text-gray-900';
/** 상세 표 — 목록 표(TABLE)와 같은 테두리 · 머리 색, 행 = 항목 | 값 */
const DETAIL_TR = `${TABLE.tr} first:border-t-0`;
const DETAIL_TH = 'w-28 border-0 bg-gray-50 px-3 py-2 text-left align-top text-xs font-medium text-gray-500 md:w-40';
/** 값 칸 — 긴 주소가 표를 옆으로 밀지 않게 어디서든 꺾는다. 앱 전역 표 규칙(가운데 · 큰 글자)이 있어도 카드와 같은 왼쪽 · text-sm */
const DETAIL_TD = `border-0 px-3 py-2 text-left align-top text-sm ${DD} [overflow-wrap:anywhere]`;
/** 이름 칸은 모바일에서 좁게 (값이 잘게 꺾이지 않게) */
const DETAIL_DL = (L5: boolean) => `grid grid-cols-[minmax(4.5rem,6rem)_1fr] gap-x-4 gap-y-2 text-sm ${L5 ? 'md:grid-cols-[minmax(4.5rem,9rem)_1fr_minmax(4.5rem,9rem)_1fr]' : 'md:grid-cols-[minmax(4.5rem,9rem)_1fr]'}`;
const DETAIL_DT = 'min-w-0 break-words text-gray-500';
/** 넓은 항목(묶음 · 하위 목록 · 긴 글) — 모바일은 이름 아래에 값. L5 PC 는 늘 새 줄에서 시작해 이름과 값이 엇갈리지 않게 */
const WIDE_DT = (L5: boolean) => `col-span-2 md:col-span-1${L5 ? ' md:col-start-1' : ''}`;
const WIDE_DD = (L5: boolean) => `col-span-2 ${L5 ? 'md:col-span-3' : 'md:col-span-1'}`;

/** 요약 카드 격자 — 모바일 두 칸, PC 는 개수에 맞춰 (Tailwind 가 찾을 수 있게 클래스를 그대로 적는다) */
const statGrid = (n: number) => `grid grid-cols-2 gap-3 ${n <= 2 ? 'md:grid-cols-2' : n % 3 === 0 && n % 4 !== 0 ? 'md:grid-cols-3' : 'md:grid-cols-4'}`;
const STAT_DT = 'break-words text-xs text-gray-500';
/** 긴 금액도 칸을 밀지 않게 어디서든 꺾는다 */
const STAT_DD = 'mt-1 text-lg font-semibold tabular-nums text-gray-900 [overflow-wrap:anywhere] md:text-2xl';

function detailFiles(c: Ctx): OutputFile[] {
  const k = kitOf(c.kitKind === 'tailwind' ? 'tailwind' : 'sharedui');
  const u = newUses();
  const call = callOf(c);
  const s = c.spec;
  const L4 = c.level >= 4;
  const L5 = c.level >= 5;
  const extra = [
    ...(c.rules.length ? [{ name: 'renderActions', type: `(blocked: { ${c.rules.map((r) => `${r.key}: string | null`).join('; ')} }) => ReactNode`, optional: true, doc: `이 항목의 버튼 (${c.rules.map((r) => (r.key === 'edit' ? '수정' : '삭제')).join(' · ')}) — blocked 는 막힌 이유, 막히지 않았으면 null` }] : []),
    ...backProp(c),
  ];
  const pr = propsOf(c, call, extra);
  const guards = [
    '',
    `  if (isLoading) return ${k.loading()};`,
    ...errorGuard(c, k),
    `  if (data === undefined) return ${k.message('아직 불러온 데이터가 없습니다 (조회 조건이 비었거나 요청 전).')};`,
    '',
    ...(c.notice ? [`  const notice = statusNotice(${accessExpr('data', c.notice.acc)});`] : []),
  ];
  const conditions = [...localConditions(c), ...(c.notice ? k.noticeClassDecl() : [])];
  /** 버튼 · 안내 상자를 상세 위에 */
  const withTop = (body: string[]) => {
    const top = [
      ...(c.rules.length ? ['{renderActions && (', '  <div className="flex flex-wrap items-center justify-end gap-2">', `    {renderActions({ ${c.rules.map((r) => `${r.key}: ${blockedExpr(r, 'data')}`).join(', ')} })}`, '  </div>', ')}'] : []),
      ...(c.notice ? k.statusNotice() : []),
    ];
    return top.length ? ['    <div className="flex flex-col gap-4">', ...ind(top, 6), ...ind(body, 2), '    </div>'] : body;
  };
  const table = c.shape === 'table';
  // 요약 카드로 뺄 숫자 항목 — 나머지는 지금 모양(표 · 카드) 그대로 아래에
  const stat = (col: Col) => !!c.input.summary && isStat(col.role, col.acc);
  const statCount = c.cols.filter(stat).length;
  const hasRest = statCount < c.cols.length;
  /** 요약 카드 + 나머지 — 요약 카드가 없으면 나머지 그대로 */
  const layout = (stats: string[], rest: string[]) =>
    !statCount ? rest : !hasRest ? stats : ['    <div className="flex flex-col gap-4">', ...ind(stats, 2), ...ind(rest, 2), '    </div>'];
  const restDoc = table ? '표 — 항목 | 값' : '카드 — 항목 : 값';
  const doc = docLines(c, `${statCount ? `요약 화면 (숫자 카드${hasRest ? ` · 나머지는 ${restDoc}` : ''}` : `상세 화면 (${restDoc}`} · 로딩 · 오류${L5 && !table && hasRest ? ' · PC 두 칸' : ''})`, usageOf(c, call.props));
  if (c.level === 1) {
    const tiles = c.cols.filter(stat).flatMap((col) => [
      `      <div className="${CARD}">`,
      `        <dt className="${STAT_DT}">${jsxText(col.label)}</dt>`,
      `        <dd className="${STAT_DD}">`,
      ...ind(jsxChild(cellLines(c, col, 'data', k, u)), 10),
      '        </dd>',
      '      </div>',
    ]);
    const items = c.cols.filter((col) => !stat(col)).flatMap((col) => {
      const lines = cellLines(c, col, 'data', k, u);
      return table
        ? [`        <tr className="${DETAIL_TR}">`, `          <th scope="row" className="${DETAIL_TH}">${jsxText(col.label)}</th>`, `          <td className="${DETAIL_TD}">`, ...ind(jsxChild(lines), 12), '          </td>', '        </tr>']
        : [`      <dt className="${DETAIL_DT}">${jsxText(col.label)}</dt>`, `      <dd className="${DD}">`, ...ind(jsxChild(lines), 8), '      </dd>'];
    });
    const qk = screenKey(s, call.args);
    return [
      fixSharedImports(c, k, c.files.view, [
        ...(c.rules.length ? ["import type { ReactNode } from 'react';"] : []),
        "import { useQuery } from '@tanstack/react-query';",
        `import { ${s.fnName} } from '${c.apiFrom(c.files.view)}';`,
        '@@SHARED@@',
        '',
        ...conditions,
        ...pr.decl,
        ...doc,
        `export function ${c.n.comp}(${pr.sig}) {`,
        `  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ${qk}, queryFn: () => ${s.fnName}(${call.args.join(', ')})${call.gate ? `, enabled: !!${call.gate}` : ''}${inlineQueryOptions(s)} });`,
        ...guards,
        '  return (',
        ...withTop(layout(
          [`    <dl className="${statGrid(statCount)}">`, ...tiles, '    </dl>'],
          table
            ? [`    ${TABLE.wrap}`, `      ${TABLE.table}`, '        <tbody>', ...ind(items, 4), '        </tbody>', '      </table>', '    </div>']
            : [`    <div className="${CARD}">`, `      <dl className="${DETAIL_DL(false)}">`, ...ind(items, 2), '      </dl>', '    </div>'],
        )),
        '  );',
        '}',
      ]),
    ];
  }
  const vfields: ViewField[] = L4 ? c.cols.map((col) => viewField(col.acc, col.plan, c.n.data, u, true)) : [];
  const arg = L4 ? 'view' : 'data';
  const argType = L4 ? c.n.view : 'Data';
  const isWide = (col: (typeof c.cols)[number]) => c.level >= 3 && !table && (col.role === 'object' || col.role === 'list' || col.role === 'longText');
  const anyWide = c.cols.some(isWide);
  const defOf = (col: Col): string[] => {
    const vf = vfields[c.cols.indexOf(col)];
    const lines = L4 ? vf.render(`view.${vf.name}`, k, u, true) : cellLines(c, col, 'data', k, u);
    const wide = isWide(col);
    const render = arrow(arg, lines);
    const docl = c.level >= 3 ? [`  // ${col.key} — ${roleDoc(col)}`] : [];
    const head = `  { key: ${quote(col.key)}, label: ${quote(col.label)}${wide ? ', wide: true' : ''}, render: `;
    return render.length === 1 ? [...docl, `${head}${render[0]} },`] : [...docl, `${head}${render[0]}`, ...ind(render.slice(1), 2), '  },'];
  };
  const statDefs = c.cols.filter(stat).flatMap(defOf);
  const defs = c.cols.filter((col) => !stat(col)).flatMap(defOf);
  const modelFile = c.files.model;
  const fromModel: string[] = L4 ? [`type ${c.n.view}`, c.n.toView] : [];
  if (c.level === 3) {
    for (const r of [...u.rules].sort()) fromModel.push(r);
    if (u.format.size) fromModel.push(...[...u.format].sort());
  }
  if (u.toneClass) fromModel.push('TONE_CLASS');
  if (c.level >= 3) fromModel.push(...conditionNames(c));
  const code = [
    table || !hasRest ? "import type { ReactNode } from 'react';" : "import { Fragment, type ReactNode } from 'react';",
    `import { ${s.hookName} } from '${c.hookFrom(c.files.view)}';`,
    ...(L4 ? [] : apiTypeImport(c)),
    ...(fromModel.length && modelFile ? [`import { ${fromModel.join(', ')} } from '${importSpec(c.rule, c.files.view, modelFile)}';`] : []),
    '@@SHARED@@',
    '',
    ...(L4 ? [] : [`type Data = ${dataType(c)};`, '']),
    '/** 상세 항목 — 순서 · 라벨 · 값 (항목을 바꿀 때는 여기만) */',
    'interface Item {',
    '  key: string;',
    '  label: string;',
    ...(anyWide ? [`  /** 묶음 · 하위 목록 · 긴 글 — 모바일은 이름 아래에 값${L5 ? ', PC 는 한 줄을 다 쓴다' : ''} */`, '  wide?: boolean;'] : []),
    `  render: (${arg}: ${argType}) => ReactNode;`,
    '}',
    '',
    ...(statCount ? ['/** 요약 카드 — 큰 숫자로 보이는 항목 */', 'const stats: Item[] = [', ...statDefs, '];', ''] : []),
    ...(hasRest ? ['const items: Item[] = [', ...defs, '];', ''] : []),
    ...conditions,
    ...pr.decl,
    ...doc,
    `export function ${c.n.comp}(${pr.sig}) {`,
    `  const { data, isLoading, isError, error, refetch } = ${s.hookName}(${call.args.join(', ')});`,
    ...guards,
    ...(L4 ? [`  const view = ${c.n.toView}(data);`] : []),
    '  return (',
    ...withTop(layout(
      [
        `    <dl className="${statGrid(statCount)}">`,
        '      {stats.map((it) => (',
        `        <div key={it.key} className="${CARD}">`,
        `          <dt className="${STAT_DT}">{it.label}</dt>`,
        `          <dd className="${STAT_DD}">{it.render(${arg})}</dd>`,
        '        </div>',
        '      ))}',
        '    </dl>',
      ],
      table
        ? [
            `    ${TABLE.wrap}`,
            `      ${TABLE.table}`,
            '        <tbody>',
            '          {items.map((it) => (',
            `            <tr key={it.key} className="${DETAIL_TR}">`,
            `              <th scope="row" className="${DETAIL_TH}">{it.label}</th>`,
            `              <td className="${DETAIL_TD}">{it.render(${arg})}</td>`,
            '            </tr>',
            '          ))}',
            '        </tbody>',
            '      </table>',
            '    </div>',
          ]
        : [
            `    <div className="${CARD}">`,
            `      <dl className="${DETAIL_DL(L5)}">`,
            '        {items.map((it) => (',
            '          <Fragment key={it.key}>',
            `            <dt className=${anyWide ? `{\`${DETAIL_DT} \${it.wide ? '${WIDE_DT(L5)}' : ''}\`}` : `"${DETAIL_DT}"`}>{it.label}</dt>`,
            `            <dd className=${anyWide ? `{\`${DD} \${it.wide ? '${WIDE_DD(L5)}' : ''}\`}` : `"${DD}"`}>{it.render(${arg})}</dd>`,
            '          </Fragment>',
            '        ))}',
            '      </dl>',
            '    </div>',
          ],
    )),
    '  );',
    '}',
  ];
  const out = fixSharedImports(c, k, c.files.view, code);
  const files = [out];
  if (c.level === 3 && modelFile) files.push(displayFile(c, k, u));
  if (L4 && modelFile) files.push(viewModelFile(c, k, u, vfields));
  const chk = c.level >= 5 && modelFile ? viewCheckFile(c, vfields) : null;
  if (chk) files.push(chk);
  return files;
}

/** 이미지 · 파일 화면 — 응답(Blob)을 공통 FileView 로 (이미지면 <img>, 아니면 내려받기). 2단계 · API 테스트 실사용 화면과 같은 부품 */
function fileFiles(c: Ctx): OutputFile[] {
  const k = kitOf(c.kitKind === 'tailwind' ? 'tailwind' : 'sharedui');
  const call = callOf(c);
  const s = c.spec;
  const pr = propsOf(c, call, backProp(c));
  // 대체 글자는 설명의 첫 부분만 (요약 — 긴 설명 앞)
  const alt = (c.input.description.trim() || s.desc || '응답 이미지').split(' — ')[0];
  const qk = screenKey(s, call.args);
  const query =
    c.level === 1
      ? `  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ${qk}, queryFn: () => ${s.fnName}(${call.args.join(', ')})${call.gate ? `, enabled: !!${call.gate}` : ''}${inlineQueryOptions(s)} });`
      : `  const { data, isLoading, isError, error, refetch } = ${s.hookName}(${call.args.join(', ')});`;
  return [
    fixSharedImports(c, k, c.files.view, [
      "import { useEffect, useState } from 'react';",
      ...(c.level === 1
        ? ["import { useQuery } from '@tanstack/react-query';", `import { ${s.fnName} } from '${c.apiFrom(c.files.view)}';`]
        : [`import { ${s.hookName} } from '${c.hookFrom(c.files.view)}';`]),
      '@@SHARED@@',
      '',
      // 표시 규칙 파일이 없는 화면이라 레벨과 상관없이 이 파일 안에
      ...conditionDecl(c),
      ...pr.decl,
      ...docLines(c, '이미지 · 파일 화면 (이미지면 그림, 아니면 내려받기 · 로딩 · 오류)', usageOf(c, call.props)),
      `export function ${c.n.comp}(${pr.sig}) {`,
      query,
      '',
      `  if (isLoading) return ${k.loading()};`,
      ...errorGuard(c, k),
      `  if (data === undefined) return ${k.message('아직 불러온 데이터가 없습니다 (조회 조건이 비었거나 요청 전).')};`,
      '',
      '  return (',
      `    <div className="${CARD}">`,
      `      <${FILE_VIEW} file={data} alt=${JSON.stringify(alt)} />`,
      '    </div>',
      '  );',
      '}',
      '',
      ...fileViewDecl(),
    ]),
  ];
}

/** sharedUI import 는 화면 코드를 다 만든 뒤에야 쓴 부품을 안다 — 자리표(@@SHARED@@)를 바꾼다 */
function fixSharedImports(c: Ctx, k: Kit, path: string, code: string[]): OutputFile {
  const imports = sharedUiImportsFor(c, k);
  return file(path, code.flatMap((l) => (l === '@@SHARED@@' ? imports : [l])));
}

/* ───────────────────────── 입력 · 검색 화면 (3-B) ───────────────────────── */

/**
 * 목록 위 검색 조건 — {목록}WithSearch: 2단계 검색 조건 폼 → 적용된 조건을 목록 화면 props 로 (목록 화면은 그대로 둔다).
 * 페이지 · 크기 · 정렬 · 커서 입력칸은 그리지 않는다
 */
function searchScreen(c: Ctx, structure?: StructureId): OutputFile {
  const call = callOf(c);
  const s = c.spec;
  const g = s.enabledBy;
  const gateArg = enabledArgs(s);
  const props = new Set(screenProps(c, ownNames(c), call).map((p) => p.name));
  const own = ownNames(c);
  // 처음부터 조건 없이 조회한다 — 꼭 넣어야 하는 조건이 있으면 검색한 뒤에
  const hiddenNames = [...own, c.a.pageParam?.name, c.a.sizeParam?.name];
  const always = s.bodyMode !== 'exampleFields' && !requestRows(s).some((r) => r.required && !hiddenNames.includes(r.name));
  const onSelect = c.select ? ' onSelect={onSelect}' : '';
  // 화면이 정하는 값 — 목록이 쓰는 페이지 · 크기, 그 밖의 페이지 · 크기 · 정렬 · 커서 이름 (값은 2단계 기본값 그대로)
  const skip = (c.input.form?.fields ?? []).map((f) => f.name.trim()).filter((nm) => nm === c.a.pageParam?.name || nm === c.a.sizeParam?.name || own.includes(nm) || isPagingParam(nm));
  const list = c.n.comp;
  const of = `${list}Of`;
  return formScreen(c.input, c.settings, c.level, c.kitKind, structure, {
    name: `${list}WithSearch`,
    slice: kebab(list),
    skip,
    always,
    props: c.select ? [{ name: 'onSelect', type: `${c.n.props}['onSelect']`, doc: `행을 눌렀을 때 — 상세(${c.input.detail!.fnName})로 ${c.select.key} 를 넘긴다` }] : [],
    result: (fc) => {
      const toArgs = fc.n.toArgs;
      let body: string[];
      if (c.level >= 4) {
        // L4+: 요청 인자 = Params 객체 하나 → 목록의 params (페이지 · 크기는 목록이 덮어쓴다)
        const pa = argsFor(s, gateArg).find((x) => x.name === 'params');
        const filled = `${toArgs}(data)${pa?.optional ? ' ?? {}' : ''}`;
        const attrs = (props.has('params') ? ` params={${always ? `data ? ${filled} : {}` : filled}}` : '') + (g ? ` ${g}={${g}}` : '') + onSelect;
        body = [`  return <${list}${attrs} />;`];
      } else {
        // L1~3: 요청 인자 = 위치 인자 묶음 → 목록 props 인 것만 꺼낸다 (페이지 · 크기 · 조회 조건 자리는 비운다)
        const pos = c.level === 1 ? positionalArgs(s) : positionalArgs(s, gateArg);
        const names = pos.map((p) => (props.has(p.name) && p.name !== g ? p.name : ''));
        while (names.length && !names[names.length - 1]) names.pop();
        const args = `${toArgs}(data${c.level >= 2 && g ? `, ${g}` : ''})`;
        const attrs = names.map((nm, i) => (nm ? ` ${nm}={${always ? `args?.[${i}]` : nm}}` : '')).join('') + (g ? ` ${g}={${g}}` : '') + onSelect;
        body = [...(names.length ? [always ? `  const args = data ? ${args} : undefined;` : `  const [${names.join(', ')}] = ${args};`] : []), `  return <${list}${attrs} />;`];
      }
      return {
        jsx: (applied) => `<${of} data={${applied}}${g ? ` ${g}={${g}}` : ''}${onSelect} />`,
        lines: [
          `/** 검색 조건 → 목록 화면 props — 2단계 ${toArgs} 가 1단계 ${c.level === 1 ? '함수' : '훅'} 인자 모양으로 바꾼다 (페이지 · 크기는 목록이 정한다) */`,
          `function ${of}({ data${g ? `, ${g}` : ''}${c.select ? ', onSelect' : ''} }: { data: ${fc.n.data}${always ? ' | null' : ''}${g ? `; ${g}: ${s.enabledByType}` : ''}${c.select ? `; onSelect?: ${c.n.props}['onSelect']` : ''} }) {`,
          ...body,
          '}',
        ],
        modelValues: [toArgs],
        modelTypes: [fc.n.data],
        local: [[list, c.files.view]],
        localTypes: c.select ? [[c.n.props, c.files.view]] : [],
      };
    },
  }).file;
}

/** 변경 API — 입력 화면 하나 (+ FSD 공개 API) */
function formOnly(input: ComponentInput, settings: ComponentSettings, level: Level, variants: Variants, structure?: StructureId): GenerateResult {
  if (!input.form) return { files: [], warnings: ['① 에서 다시 가져오세요 — 입력칸(2단계 폼 입력)이 없습니다.'] };
  const name = pascalCase(input.name) || 'Form';
  const slice = kebab(name);
  const { file: f, ctx: fc, source } = formScreen(input, settings, level, variants.kit === 'tailwind' ? 'tailwind' : 'sharedui', structure, { name, slice });
  const files = [f];
  const index = screenPathOf(fc.rule, 'index', { f: slice, d: fc.spec.domain });
  if (index) files.push(file(index, [`/** ${name} 공개 API */`, `export { ${name}${hasPropsType(f.code, `${name}Props`) ? `, type ${name}Props` : ''} } from '${importSpec(fc.rule, index, f.path)}';`]));
  const warnings: string[] = [];
  if (input.source && !source) warnings.push(`지금 값(${input.source.fnName})을 채우지 않았습니다 — 2단계 ③ 에서 경로 값의 "입력칸 대신 화면이 props 로 받기" 를 켜세요.`);
  if (source?.missing.length) warnings.push(`상세 조회(${source.spec.fnName}) 응답에 없는 입력칸 ${source.missing.join(', ')} 은(는) 기본값으로 시작합니다 — 그대로 저장하면 서버의 값을 덮어쓸 수 있으니 확인하세요.`);
  return { files, warnings };
}

/* ───────────────────────── 입구 ───────────────────────── */

/** 화면 파일이 props 타입을 내보내는지 */
const hasPropsType = (code: string, props: string) => new RegExp(`export (interface|type) ${props}\\b`).test(code);

export function generateComponent(input: ComponentInput, settings: ComponentSettings, level: Level, variants: Variants = {}, structure?: StructureId): GenerateResult {
  if (!input.api) return { files: [], warnings: ['① 에서 1단계 API 를 가져오세요.'] };
  if (analyzeScreen(input.api).kind === 'form') return formOnly(input, settings, level, variants, structure);
  const c = makeCtx(input, settings, level, variants, structure);
  if (c.a.kind === 'none') return { files: [], warnings: c.a.why };
  if (c.a.kind === 'file') {
    const files = fileFiles(c);
    if (c.files.index) files.push(file(c.files.index, [`/** ${c.n.comp} 공개 API */`, `export { ${c.n.comp}${hasPropsType(files[0].code, c.n.props) ? `, type ${c.n.props}` : ''} } from '${importSpec(c.rule, c.files.index, c.files.view)}';`]));
    return { files, warnings: c.warnings };
  }
  if (!c.cols.length) return { files: [], warnings: [...c.warnings, '③ 화면 설계표에서 보일 열을 하나 이상 켜 주세요.'] };
  const files = c.a.kind === 'list' ? (level === 1 ? listL1(c) : listL2(c)) : detailFiles(c);
  const withSearch = c.a.kind === 'list' && input.withSearch && input.form ? searchScreen(c, structure) : null;
  if (withSearch) files.push(withSearch);
  // 표기 함수 파일 (여러 화면이 같이 쓰는 공통 파일)
  if (c.files.format && files.some((f) => /\bformat(Number|Date)\(/.test(f.code))) files.push(file(c.files.format, FORMAT_FILE));
  // 화면 슬라이스 공개 API (FSD)
  if (c.files.index) {
    const exp = [`export { ${c.n.comp}${hasPropsType(files[0].code, c.n.props) ? `, type ${c.n.props}` : ''} } from '${importSpec(c.rule, c.files.index, c.files.view)}';`];
    if (withSearch) {
      const nm = `${c.n.comp}WithSearch`;
      exp.push(`export { ${nm}${withSearch.code.includes(`export interface ${nm}Props`) ? `, type ${nm}Props` : ''} } from '${importSpec(c.rule, c.files.index, withSearch.path)}';`);
    }
    if (level >= 4 && c.files.model) exp.push(`export type { ${[c.n.data, ...(c.a.kind === 'list' ? [c.n.row] : []), c.n.view].join(', ')} } from '${importSpec(c.rule, c.files.index, c.files.model)}';`);
    files.push(file(c.files.index, [`/** ${c.n.comp} 공개 API */`, ...exp]));
  }
  if (c.select === null && input.linkDetail && input.detail && c.a.kind === 'list') c.warnings.push(`상세로 넘길 ${input.detail.field} 가 목록 행에 없어 행 누르기(onSelect)를 만들지 않았습니다.`);
  return { files, warnings: c.warnings };
}

/* ───────────────────────── 미리 보기 props ───────────────────────── */

/** 본문(JSON) 조회의 예시 값 — 화면이 정하는 값은 뺀다 */
function bodySample(c: Ctx): Record<string, unknown> {
  const own = new Set([c.a.pageParam?.name, c.a.sizeParam?.name, ...ownNames(c)]);
  try {
    return Object.fromEntries(Object.entries(JSON.parse(c.input.api!.bodyExample) as Record<string, unknown>).filter(([k]) => !own.has(k)));
  } catch {
    return {};
  }
}

/**
 * 미리 보기에서 화면에 넘길 props — 조회 조건 · enabled 조건 (페이지 · 크기는 화면이 정하므로 없음).
 * 값은 saved(API 테스트 저장값)에서, 없으면 필수 값만 예시로 채운다 (숫자 1 · 선택지 첫째 · 글자 'test'). 검색 조건 화면은 enabled 조건만.
 */
export function previewProps(input: ComponentInput, settings: ComponentSettings, level: Level, variants: Variants, saved: Record<string, string>, structure?: StructureId): Record<string, unknown> {
  if (!input.api) return {};
  const a = analyzeScreen(input.api);
  if (a.kind === 'form' || a.kind === 'none') return {};
  const c = makeCtx(input, settings, level, variants, structure);
  const g = c.spec.enabledBy;
  if (a.kind === 'list' && input.withSearch && input.form) return g ? { [g]: enabledSample(c.spec) } : {};
  const rows = [...c.spec.pathParams, ...c.spec.queryParams, ...(c.spec.bodyMode === 'rows' ? c.spec.bodyRows : [])];
  const valueOf = (name: string, required: boolean): unknown => {
    const row = rows.find((r) => r.name === name);
    const raw = saved[name];
    if (raw !== undefined && raw !== '') return row?.type === 'number' ? Number(raw) : row?.type === 'boolean' ? raw === 'true' : raw;
    if (!required) return undefined;
    if (row?.enum?.length) return row.enum[0];
    return row?.type === 'number' ? 1 : row?.type === 'boolean' ? false : 'test';
  };
  const out: Record<string, unknown> = {};
  for (const p of screenProps(c, ownNames(c), callOf(c))) {
    if (p.name === g) out[p.name] = enabledSample(c.spec);
    else if (p.name === 'body' && c.spec.bodyFields) out.body = bodySample(c);
    else if (p.name === 'params') {
      const own = new Set([c.a.pageParam?.name, c.a.sizeParam?.name, ...ownNames(c), c.more ? c.spec.infinite!.param.name : undefined]);
      out.params = Object.fromEntries(rows.filter((r) => !own.has(r.name)).map((r) => [r.name, valueOf(r.name, r.required)]).filter(([, v]) => v !== undefined));
      if (c.spec.bodyFields) out.params = { ...bodySample(c), ...(out.params as object) };
    } else {
      const v = valueOf(p.name, !p.optional);
      if (v !== undefined) out[p.name] = v;
    }
  }
  return out;
}
