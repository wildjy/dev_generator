/**
 * 실사용 화면 코드 생성 — 생성된 훅을 실제 화면에서 쓰는 컴포넌트 (L2 이상).
 *   조회: 로딩 · 오류(다시 시도) · 조회 전 · 빈 화면 · 데이터 · 새로 고침
 *     데이터는 응답 값을 빠짐없이 그린다 — 단순 값은 항목 · 값, 중첩 객체는 묶음, 객체 배열은 표(값이 단순하면) 또는 카드, 원시 값 배열은 쉼표로
 *   무한 스크롤: 페이지별 목록 + 더 보기 / 마지막 안내
 *   변경: 입력 폼 → 저장(처리 중) → 성공 · 실패
 * API 테스트 › 실사용 화면이 이 코드를 그대로 실행해 보여 주고, verify 가 tsc 로 검사한다.
 */
import { type Arg, type Field, positionalArgs, type Shape, type Spec } from '@/entities/api';
import type { OutputFile } from '@/shared/lib/generator';
import { pathOf, structureOf, type StructureId } from '@/shared/config/structure';
import { importSpec, resolveSpec } from '@/shared/lib/modulePath';
import { idOf, isSimple, labelOf, listOf, MAX_DEPTH, MAX_ITEMS, primOf, type Prim, prop, totalOf, unwrap } from './fields';
import { ind, jsxText, type Kit, kitOf, sharedUiImports, type UsageFlavor } from './kit';

export interface UsageView {
  /** 화면 종류 */
  kind: 'query' | 'infinite' | 'mutation';
  /** 컴포넌트 이름 (예: ProductsView) */
  name: string;
  /** 이 화면이 쓰는 생성 훅 (예: useProducts · useProductsInfinite) */
  hook: string;
  file: OutputFile;
}

const enabledExtra = (s: Spec): Arg[] => (s.enabledBy ? [{ name: s.enabledBy, type: 'string', optional: false }] : []);
const baseName = (s: Spec) => s.hookName.replace(/^use/, '').replace(/Mutation$/, '');
const BUILTIN = new Set(['Omit', 'Pick', 'Partial', 'Record', 'Array', 'Readonly', 'Required', 'Date']);

/**
 * 생성 파일의 import type 문에서 이름 → 화면 파일(viewPath)이 쓸 import 경로.
 * 생성 파일 안의 경로를 파일로 풀어 화면 위치에서 다시 계산한다 (못 풀면 — 평면 구조의 별칭 설정 — 그대로).
 */
function typeSources(files: OutputFile[], viewPath: string, rule: ReturnType<typeof structureOf>): Map<string, string> {
  const m = new Map<string, string>();
  const has = (p: string) => files.some((f) => f.path === p);
  for (const f of files)
    for (const g of f.code.matchAll(/import type \{([^}]+)\} from '([^']+)'/g)) {
      const target = resolveSpec(f.path, g[2], has);
      const spec = target ? importSpec(rule, viewPath, target) : g[2];
      for (const n of g[1].split(',').map((x) => x.trim()).filter(Boolean)) if (!m.has(n)) m.set(n, spec);
    }
  return m;
}

function header(s: Spec, k: Kit, settings: { sharedUiPath?: string }, lines: { react?: string[]; hook: string; hookFrom: string; types: string[] }, typeSrc: Map<string, string>) {
  const out: string[] = [];
  if (lines.react?.length) out.push(`import { ${lines.react.join(', ')} } from 'react';`);
  out.push(`import { ${lines.hook} } from '${lines.hookFrom}';`);
  const src = typeSrc;
  const byPath = new Map<string, string[]>();
  for (const t of [...new Set(lines.types)].sort()) {
    const p = src.get(t);
    if (p) byPath.set(p, [...(byPath.get(p) ?? []), t]);
  }
  for (const [p, names] of byPath) out.push(`import type { ${names.join(', ')} } from '${p}';`);
  if (k.flavor === 'sharedui') out.push(...sharedUiImports(k.used, settings.sharedUiPath ?? ''));
  return out;
}

const typeNames = (types: string[]) => types.flatMap((t) => t.match(/\b[A-Z][A-Za-z0-9_]*\b/g) ?? []).filter((n) => !BUILTIN.has(n));
const propsSig = (args: Arg[]) => (args.length ? `{ ${args.map((a) => a.name).join(', ')} }: { ${args.map((a) => `${a.name}${a.optional ? '?' : ''}: ${a.type}`).join('; ')} }` : '');
const doc = (s: Spec, what: string, usage: string) => ['/**', ` * ${s.desc ? `${s.desc} — ` : ''}${what}`, ` * 사용: ${usage}`, ' */'];
const usageOf = (name: string, args: Arg[]) => `<${name}${args.map((a) => ` ${a.name}={…}`).join('')} />`;

/* ───────────────────────── 응답 값 전부 그리기 ───────────────────────── */

/** 목록 변수 이름 — 겹친 목록마다 item · item2 · item3 … (순번은 index · index2 …) */
const itemVar = (depth: number) => (depth === 0 ? 'item' : `item${depth + 1}`);
const indexVar = (v: string) => v.replace(/^item/, 'index');

/** 객체의 필드 전부 — 단순 값은 항목 · 값 목록으로 한데, 중첩 객체 · 객체 배열은 필드 이름 제목 아래에 */
function objectBlock(fields: Field[], obj: string, depth: number, k: Kit): string[] {
  const simple = fields.filter((f) => isSimple(f.shape));
  const out = simple.length ? k.detail(simple, obj) : [];
  for (const f of fields.filter((x) => !isSimple(x.shape))) {
    const v = prop(obj, f.key);
    const u = unwrap(f.shape);
    const body = nestedBlock(u.shape, v, depth, k);
    out.push(
      '<div className="flex flex-col gap-2">',
      `  <h4 className="text-xs font-semibold text-gray-500">${jsxText(labelOf(f))}</h4>`,
      ...ind(f.optional || u.nullable ? [`{${v} == null ? (`, '  <p className="text-sm text-gray-400">-</p>', ') : (', ...ind(body, 2), ')}'] : body, 2),
      '</div>',
    );
  }
  return out;
}

/** 중첩 값 하나 (요소 하나로) — 너무 깊거나 모양을 모르면 JSON */
function nestedBlock(sh: Shape, expr: string, depth: number, k: Kit): string[] {
  if (depth >= MAX_DEPTH) return [jsonPre(expr)];
  if (sh.kind === 'object' && sh.fields.length)
    return ['<div className="flex flex-col gap-3 rounded-lg border border-gray-200 p-3">', ...ind(objectBlock(sh.fields, expr, depth + 1, k), 2), '</div>'];
  if (sh.kind === 'array') return listBlock(sh.item, expr, depth, k);
  return [jsonPre(expr)];
}

/**
 * 목록 (요소 하나로): 객체이고 값이 모두 단순하면 표, 중첩이 있으면 카드(항목마다 objectBlock), 원시 값이면 줄 목록.
 * key = 행 key 로 쓸 필드 (없으면 순번)
 */
function listBlock(item: Shape, rows: string, depth: number, k: Kit, key?: Field): string[] {
  const v = itemVar(depth);
  const keyExpr = key ? prop(v, key.key) : undefined;
  if (item.kind === 'object' && item.fields.length && depth < MAX_DEPTH) {
    if (item.fields.every((f) => isSimple(f.shape))) return k.table(item.fields, rows, keyExpr, v);
    return [
      '<div className="flex flex-col gap-2">',
      `  {${rows}.map((${v}${keyExpr ? '' : `, ${indexVar(v)}`}) => (`,
      `    <div key={${keyExpr ?? indexVar(v)}} className="flex flex-col gap-3 rounded-lg border border-gray-200 p-3">`,
      ...ind(objectBlock(item.fields, v, depth + 1, k), 6),
      '    </div>',
      '  ))}',
      '</div>',
    ];
  }
  if (isSimple(item))
    return [
      '<ul className="flex flex-col gap-1 text-sm">',
      `  {${rows}.map((${v}, ${indexVar(v)}) => (`,
      `    <li key={${indexVar(v)}}>{${v} == null ? '-' : String(${v})}</li>`,
      '  ))}',
      '</ul>',
    ];
  return [jsonPre(rows)];
}

/* ───────────────────────── 조회 ───────────────────────── */

/** 데이터가 있을 때의 화면 (return 문까지) */
function queryBody(s: Spec, k: Kit): string[] {
  const refresh = k.textButton("{isFetching ? '새로 고치는 중…' : '새로 고침'}", '() => refetch()', 'isFetching');
  const wrap = (top: string[], inner: string[]) => [
    'return (',
    '  <section className="flex flex-col gap-3">',
    '    <div className="flex items-center justify-between gap-2">',
    ...ind(top, 6),
    ...ind(refresh, 6),
    '    </div>',
    ...ind(inner, 4),
    '  </section>',
    ');',
  ];
  if (s.respKind === 'void') return wrap([k.count('요청이 끝났습니다 (응답 본문 없음)')], []);
  if (s.respKind === 'text') return wrap([k.count('텍스트 응답')], ['<p className="whitespace-pre-wrap text-sm text-gray-900">{data}</p>']);
  const root = s.respModel?.root;
  const list = listOf(root);
  if (list) {
    const rowsExpr = list.field ? prop('data', list.field.key) : 'data';
    const total = totalOf(root);
    // 목록 말고 함께 온 값 (페이지 정보 등) — 전체 개수는 위 개수 표시에 쓴다
    const others = root?.kind === 'object' ? root.fields.filter((f) => f !== list.field && f !== total) : [];
    const inner = listBlock(list.item, 'rows', 0, k, idOf(list.item));
    return [
      `const rows = ${rowsExpr};`,
      ...wrap(
        [k.count(total ? `전체 {${prop('data', total.key)}}건` : '{rows.length}건')],
        [...objectBlock(others, 'data', 0, k), '{rows.length === 0 ? (', ...ind([k.message('데이터가 없습니다.')], 2), ') : (', ...ind(inner, 2), ')}'],
      ),
    ];
  }
  if (root?.kind === 'object' && root.fields.length) return wrap([k.count('상세')], objectBlock(root.fields, 'data', 0, k));
  if (root && primOf(root)) return wrap([k.count('값')], ['<p className="text-sm text-gray-900">{String(data)}</p>']);
  return wrap([k.count('응답')], [jsonPre('data')]);
}

function jsonPre(expr: string) {
  return `<pre className="overflow-auto rounded-lg bg-gray-50 p-3 text-xs">{JSON.stringify(${expr}, null, 2)}</pre>`;
}

function queryView(s: Spec, k: Kit, typeSrc: Map<string, string>, queriesFrom: string, settings: { sharedUiPath?: string }): string {
  const name = `${baseName(s)}View`;
  const args = s.level >= 4 ? [...(s.paramsArgType ? [{ name: 'params', type: s.paramsArgType, optional: false }] : []), ...enabledExtra(s)] : positionalArgs(s, enabledExtra(s));
  const body = queryBody(s, k);
  const fn = [
    ...doc(s, '화면 예시 (로딩 · 오류 · 조회 전 · 빈 화면 · 데이터)', usageOf(name, args)),
    `export function ${name}(${propsSig(args)}) {`,
    `  const { data, isLoading, isError, error, refetch, isFetching } = ${s.hookName}(${args.map((a) => a.name).join(', ')});`,
    '',
    `  if (isLoading) return ${k.loading()};`,
    '  if (isError)',
    '    return (',
    ...ind(k.queryError(), 6),
    '    );',
    `  if (data === undefined) return ${k.message('아직 불러온 데이터가 없습니다 (조회 조건이 비었거나 요청 전).')};`,
    '',
    ...ind(body, 2),
    '}',
  ];
  return [...header(s, k, settings, { hook: s.hookName, hookFrom: queriesFrom, types: typeNames(args.map((a) => a.type)) }, typeSrc), '', ...fn, ''].join('\n');
}

/* ───────────────────────── 무한 스크롤 ───────────────────────── */

function infiniteView(s: Spec, k: Kit, typeSrc: Map<string, string>, queriesFrom: string, settings: { sharedUiPath?: string }): string {
  const inf = s.infinite!;
  const page = inf.param.name;
  const name = `${baseName(s)}InfiniteList`;
  const hook = `${s.hookName}Infinite`;
  const t = s.pathParams.length + s.queryParams.length > 1 ? `Omit<${s.paramsArgType}, '${page}'>` : '';
  const args: Arg[] =
    s.level >= 4 ? [...(t ? [{ name: 'params', type: t, optional: false }] : []), ...enabledExtra(s)] : positionalArgs(s, enabledExtra(s)).filter((a) => a.name !== page);
  const root = s.respModel?.root;
  const list = listOf(root);
  const pageRows = list ? (list.field ? prop('page', list.field.key) : 'page') : '';
  // 행 값이 모두 단순하면 페이지별 표, 중첩이 있으면 카드 · 줄 목록 (응답 값을 빠짐없이)
  const cols = list && list.item.kind === 'object' && list.item.fields.every((f) => isSimple(f.shape)) ? list.item.fields : [];
  const id = list && idOf(list.item);
  const usesFragment = k.flavor === 'tailwind' && cols.length > 0;
  const content = list
    ? cols.length
      ? k.pagedTable(cols, pageRows, id ? prop('item', id.key) : undefined)
      : listBlock(list.item, `data.pages.flatMap((page) => ${pageRows})`, 0, k, id)
    : [jsonPre('data.pages')];
  const fn = [
    ...doc(s, `무한 스크롤 화면 예시 (${inf.how})`, usageOf(name, args)).slice(0, -1),
    ' * 스크롤로 자동으로 불러오려면 목록 끝에 둔 요소를 IntersectionObserver 로 보고 fetchNextPage() — API 코드 패턴 가이드 6장',
    ' */',
  ];
  fn.push(
    `export function ${name}(${propsSig(args)}) {`,
    `  const { data, isLoading, isError, error, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = ${hook}(${args.map((a) => a.name).join(', ')});`,
    '',
    `  if (isLoading) return ${k.loading()};`,
    '  if (isError)',
    '    return (',
    ...ind(k.queryError(), 6),
    '    );',
    `  if (data === undefined) return ${k.message('아직 불러온 데이터가 없습니다 (조회 조건이 비었거나 요청 전).')};`,
    '',
    ...(list ? [`  const count = data.pages.reduce((n, page) => n + ${pageRows}.length, 0);`] : []),
    '  return (',
    '    <section className="flex flex-col gap-3">',
    `      ${k.count(list ? '{count}건 · {data.pages.length}페이지' : '{data.pages.length}페이지')}`,
    ...(list ? ['      {count === 0 ? (', ...ind([k.message('데이터가 없습니다.')], 8), '      ) : (', ...ind(content, 8), '      )}'] : ind(content, 6)),
    ...ind(k.more(), 6),
    '    </section>',
    '  );',
    '}',
  );
  return [...header(s, k, settings, { react: usesFragment ? ['Fragment'] : [], hook, hookFrom: queriesFrom, types: typeNames(args.map((a) => a.type)) }, typeSrc), '', ...fn, ''].join('\n');
}

/* ───────────────────────── 변경 ───────────────────────── */

interface FormField {
  /** [] = 값 자체, [k] = values.k, ['body', k] = values.body.k */
  path: string[];
  label: string;
  t: Prim;
  /** 비우면 undefined(선택) / null(nullable) */
  empty: 'undefined' | 'null' | '';
  /** Swagger enum → 선택 상자 */
  options?: (string | number | boolean)[];
}

/** mutate 에 넘기는 값의 모양 (runTest 의 mutationVars · paramsObj 와 같은 규칙) */
function mutationShape(s: Spec): { kind: 'none' } | { kind: 'value'; fields: FormField[]; rest: string[] } {
  const bodyFields = (prefix: string[]): { fields: FormField[]; rest: string[] } => {
    const root = s.bodyModel?.root;
    if (root?.kind !== 'object') return { fields: [], rest: prefix.length ? [prefix.join('.')] : [] };
    const fields: FormField[] = [];
    const rest: string[] = [];
    for (const f of root.fields) {
      const p = primOf(f.shape);
      const opts = f.shape.kind === 'prim' ? f.shape.enum : f.shape.kind === 'union' ? f.shape.options.flatMap((o) => (o.kind === 'prim' ? (o.enum ?? []) : [])) : undefined;
      if (p && fields.length < MAX_ITEMS)
        fields.push({ path: [...prefix, f.key], label: f.key, t: p.t, empty: f.optional ? 'undefined' : p.nullable ? 'null' : '', options: opts?.length ? opts : undefined });
      else rest.push([...prefix, f.key].join('.'));
    }
    return { fields, rest };
  };
  const rowField = (r: { name: string; type: string; required: boolean }, path: string[]): FormField | string =>
    r.type === 'number' || r.type === 'string' || r.type === 'boolean' ? { path, label: r.name, t: r.type, empty: r.required ? '' : 'undefined' } : path.join('.') || r.name;
  const collect = (items: (FormField | string)[], more?: { fields: FormField[]; rest: string[] }) => ({
    kind: 'value' as const,
    fields: [...items.filter((x): x is FormField => typeof x !== 'string'), ...(more?.fields ?? [])],
    rest: [...items.filter((x): x is string => typeof x === 'string'), ...(more?.rest ?? [])],
  });

  if (s.level >= 4) {
    if (!s.paramsArgType) return { kind: 'none' };
    const pq = [...s.pathParams, ...s.queryParams];
    const top = pq.map((r) => rowField(r, [r.name]));
    if (s.bodyMode === 'rows') return collect([...top, ...s.bodyRows.map((r) => rowField(r, [r.name]))]);
    if (s.bodyMode === 'exampleFields') return collect(top, bodyFields([]));
    if (s.bodyMode === 'exampleWhole') return collect(top, bodyFields(['body']));
    return collect(top);
  }
  const args = positionalArgs(s);
  if (!args.length) return { kind: 'none' };
  const rows = [...s.posArgs, ...s.bodyRows];
  if (args.length === 1) {
    const a = args[0];
    if (a.name === 'body') return collect([], bodyFields([]));
    const r = rows.find((x) => x.name === a.name);
    return r ? collect([rowField(r, [])]) : collect([a.name]);
  }
  const out: (FormField | string)[] = [];
  let body: { fields: FormField[]; rest: string[] } | undefined;
  for (const a of args) {
    if (a.name === 'body') body = bodyFields(['body']);
    else {
      const r = rows.find((x) => x.name === a.name);
      out.push(r ? rowField(r, [a.name]) : a.name);
    }
  }
  return collect(out, body);
}

const keyPart = (k: string) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k));
function fieldCode(f: FormField, k: Kit): string[] {
  const value = f.path.length === 0 ? 'values' : f.path.length === 1 ? prop('values', f.path[0]) : prop(prop('values', f.path[0]), f.path[1]);
  const raw = f.t === 'boolean' ? 'e.target.checked' : f.t === 'number' ? 'Number(e.target.value)' : 'e.target.value';
  const next = f.t !== 'boolean' && f.empty ? `e.target.value === '' ? ${f.empty} : ${raw}` : raw;
  const set =
    f.path.length === 0
      ? `setValues(${next})`
      : f.path.length === 1
        ? `setValues({ ...values, ${keyPart(f.path[0])}: ${next} })`
        : `setValues({ ...values, ${keyPart(f.path[0])}: { ...${prop('values', f.path[0])}, ${keyPart(f.path[1])}: ${next} } })`;
  if (f.t === 'boolean') return k.checkbox(f.label, `!!${value}`, set);
  if (f.options) {
    // 고른 글자를 enum 타입으로 (숫자 enum 은 Number)
    const pick = `(${f.t === 'number' ? 'Number(e.target.value)' : 'e.target.value'} as typeof ${value})`;
    const setSel = set.replace(next, f.empty ? `e.target.value === '' ? ${f.empty} : ${pick}` : pick);
    return k.select(f.label, f.empty ? `${value} ?? ''` : value, f.options.map(String), !!f.empty, setSel);
  }
  return k.input(f.label, f.t === 'number' ? 'number' : 'text', f.empty ? `${value} ?? ''` : value, set);
}

const SUBMIT: Record<string, string> = { POST: '등록', PUT: '저장', PATCH: '저장', DELETE: '삭제' };

function mutationView(s: Spec, k: Kit, typeSrc: Map<string, string>, mutationsFrom: string, settings: { sharedUiPath?: string }): string {
  const name = `${baseName(s)}Form`;
  const shape = mutationShape(s);
  const has = shape.kind === 'value';
  const showData = s.respKind !== 'void';
  const valuesType = `${name}Values`;
  const result = ['mutate', 'isPending', 'isError', 'error', 'isSuccess', ...(showData ? ['data'] : [])];
  const fields = has ? shape.fields.flatMap((f) => fieldCode(f, k)) : [];
  const rest = has && shape.rest.length ? [`{/* 입력칸 없이 initial 값 그대로 보내는 값: ${shape.rest.join(', ')} */}`] : [];
  const fn = [
    ...(has ? [`/** mutate 에 넘기는 값 (훅에서 그대로 꺼낸 타입) */`, `type ${valuesType} = Parameters<ReturnType<typeof ${s.hookName}>['mutate']>[0];`, ''] : []),
    ...doc(s, '화면 예시 (입력 → 처리 중 → 성공 · 실패)', has ? `<${name} initial={{ … }} />` : `<${name} />`),
    `export function ${name}(${has ? `{ initial }: { initial: ${valuesType} }` : ''}) {`,
    ...(has ? ['  const [values, setValues] = useState(initial);'] : []),
    `  const { ${result.join(', ')} } = ${s.hookName}();`,
    '',
    '  return (',
    '    <form',
    '      className="flex flex-col gap-3"',
    '      onSubmit={(e) => {',
    '        e.preventDefault();',
    `        if (!isPending) mutate(${has ? 'values' : ''});`,
    '      }}',
    '    >',
    ...ind([...fields, ...rest, ...k.submit(SUBMIT[s.method] ?? '실행'), ...k.mutationResult(showData)], 6),
    '    </form>',
    '  );',
    '}',
  ];
  return [...header(s, k, settings, { react: has ? ['useState'] : [], hook: s.hookName, hookFrom: mutationsFrom, types: [] }, typeSrc), '', ...fn, ''].join('\n');
}

/* ───────────────────────── 입구 ───────────────────────── */

/**
 * API 하나의 실사용 화면 코드 (L2 이상, L1 은 생성 코드의 XxxExample 이 그 역할).
 * 조회는 테스트한 훅(useXxx)의 화면 + 무한 스크롤이면 useXxxInfinite 목록 화면까지 두 개.
 * files = 같은 레벨의 생성 결과 (훅 · 타입 import 경로를 여기서 찾는다)
 */
export function usageViews(s: Spec, flavor: UsageFlavor, files: OutputFile[], settings: { sharedUiPath?: string; structure?: StructureId }): UsageView[] {
  if (s.level < 2) return [];
  const suffix = flavor === 'sharedui' ? '.sharedui' : '';
  const kind = s.isMutation ? 'mutations' : 'queries';
  // 화면 파일 위치 · 훅 import 는 폴더 구조(⚙ 설정)를 따른다
  const rule = structureOf(settings.structure);
  const hookPath = pathOf(rule, kind, { d: s.domain })!;
  if (!files.some((f) => f.path === hookPath)) return [];
  const make = (k: UsageView['kind'], name: string, hook: string, code: (kit: Kit, typeSrc: Map<string, string>, from: string) => string): UsageView => {
    const path = pathOf(rule, 'view', { d: s.domain, name: `${name}${suffix}` })!;
    return {
      kind: k,
      name,
      hook,
      file: { path, label: `${name} (${flavor === 'sharedui' ? 'sharedUI' : 'Tailwind'})`, code: code(kitOf(flavor), typeSources(files, path, rule), importSpec(rule, path, hookPath)) },
    };
  };
  if (s.isMutation) return [make('mutation', `${baseName(s)}Form`, s.hookName, (k, t, from) => mutationView(s, k, t, from, settings))];
  const out = [make('query', `${baseName(s)}View`, s.hookName, (k, t, from) => queryView(s, k, t, from, settings))];
  if (s.infinite) out.push(make('infinite', `${baseName(s)}InfiniteList`, `${s.hookName}Infinite`, (k, t, from) => infiniteView(s, k, t, from, settings)));
  return out;
}
