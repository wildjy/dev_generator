/**
 * 실사용 화면 코드의 화면 부품 — 순수 Tailwind / sharedUI 두 가지.
 * 같은 화면 구조(로딩 · 오류 · 빈 화면 · 데이터 · 입력 · 버튼)를 부품만 바꿔 만든다.
 * 클래스 이름은 반드시 통째로 적는다 (Tailwind 가 이 파일에서 클래스를 찾아 앱 CSS 에 넣는다 → 미리보기에서도 같은 모양).
 */
import { type Field } from '@/entities/api';
import { cellExpr, labelOf } from './fields';

export type UsageFlavor = 'tailwind' | 'sharedui';

/** sharedUI 부품 → 가져올 위치 (sharedUI 경로 뒤) */
export const SHARED_UI_PARTS: Record<string, { from: string; named: boolean }> = {
  Button: { from: 'Button', named: true },
  TextInput: { from: 'Input/TextInput', named: true },
  Spinner: { from: 'Loading', named: true },
  NoData: { from: 'NoData', named: true },
  StatusBadge: { from: 'Badge', named: true },
  TableBase: { from: 'Table/TableBase', named: true },
};

/** 들여쓰기 */
export const ind = (lines: string[], n: number) => lines.map((l) => (l ? ' '.repeat(n) + l : l));
/** JSX 글자 안에 그대로 넣어도 되게 */
export const jsxText = (t: string) => t.replace(/[{}<>]/g, (c) => `{'${c}'}`);

export interface Kit {
  flavor: UsageFlavor;
  /** 쓴 sharedUI 부품 (import 를 만든다) */
  used: Set<string>;
  loading(): string;
  /** 안내 문구 (빈 화면 · 조회 전) */
  message(text: string): string;
  /** 조회 오류 + 다시 시도 */
  queryError(): string[];
  /** 작은 글자 버튼 (새로 고침 등) */
  textButton(label: string, onClick: string, disabled: string): string[];
  /** 개수 표시 */
  count(jsx: string): string;
  /** 목록 표 — rowsExpr 의 각 값(v, 기본 item)을 한 행으로. keyExpr 가 없으면 순번 */
  table(cols: Field[], rowsExpr: string, keyExpr: string | undefined, v?: string): string[];
  /** 무한 스크롤 표 — pages 별로 묶어 그린다 */
  pagedTable(cols: Field[], pageRows: string, keyExpr: string | undefined): string[];
  /** 상세 항목 · 값 */
  detail(fields: Field[], obj: string): string[];
  /** 더 보기 + 마지막 안내 */
  more(): string[];
  /** 입력칸 */
  input(label: string, type: 'number' | 'text', value: string, onChange: string): string[];
  checkbox(label: string, checked: string, onChange: string): string[];
  /** enum 선택 상자 (blank = 비워 둘 수 있음) */
  select(label: string, value: string, options: string[], blank: boolean, onChange: string): string[];
  submit(label: string): string[];
  mutationResult(showData: boolean): string[];
}

const th = (f: Field) => jsxText(labelOf(f));
/** 목록 변수 이름 item · item2 … 에 맞춘 순번 이름 index · index2 … */
const indexOf = (v: string) => v.replace(/^item/, 'index');

export function tailwindKit(): Kit {
  return {
    flavor: 'tailwind',
    used: new Set(),
    loading: () => '<p className="py-10 text-center text-sm text-gray-500">불러오는 중…</p>',
    message: (t) => `<p className="py-10 text-center text-sm text-gray-500">${jsxText(t)}</p>`,
    queryError: () => [
      '<div className="rounded-lg border border-red-200 bg-red-100 p-4 text-sm text-red-700">',
      '  <p>불러오지 못했습니다. ({error.message})</p>',
      '  <button type="button" className="mt-2 underline" onClick={() => refetch()}>',
      '    다시 시도',
      '  </button>',
      '</div>',
    ],
    textButton: (label, onClick, disabled) => [
      `<button type="button" className="text-xs text-gray-500 underline disabled:opacity-50" onClick={${onClick}} disabled={${disabled}}>`,
      `  ${label}`,
      '</button>',
    ],
    count: (jsx) => `<span className="text-xs text-gray-500">${jsx}</span>`,
    table: (cols, rowsExpr, keyExpr, v = 'item') => [
      '<div className="overflow-x-auto">',
      '  <table className="w-full text-left text-sm">',
      '    <thead>',
      '      <tr className="border-b border-gray-200 text-gray-500">',
      ...cols.map((c) => `        <th className="whitespace-nowrap px-2 py-2 font-medium">${th(c)}</th>`),
      '      </tr>',
      '    </thead>',
      '    <tbody>',
      `      {${rowsExpr}.map((${v}${keyExpr ? '' : `, ${indexOf(v)}`}) => (`,
      `        <tr key={${keyExpr ?? indexOf(v)}} className="border-b border-gray-100">`,
      ...cols.map((c) => `          <td className="px-2 py-2">{${cellExpr(v, c)}}</td>`),
      '        </tr>',
      '      ))}',
      '    </tbody>',
      '  </table>',
      '</div>',
    ],
    pagedTable: (cols, pageRows, keyExpr) => [
      '<div className="overflow-x-auto">',
      '  <table className="w-full text-left text-sm">',
      '    <thead>',
      '      <tr className="border-b border-gray-200 text-gray-500">',
      ...cols.map((c) => `        <th className="whitespace-nowrap px-2 py-2 font-medium">${th(c)}</th>`),
      '      </tr>',
      '    </thead>',
      '    <tbody>',
      '      {data.pages.map((page, pageIndex) => (',
      '        <Fragment key={pageIndex}>',
      `          {${pageRows}.map((item${keyExpr ? '' : ', index'}) => (`,
      `            <tr key={${keyExpr ?? 'index'}} className="border-b border-gray-100">`,
      ...cols.map((c) => `              <td className="px-2 py-2">{${cellExpr('item', c)}}</td>`),
      '            </tr>',
      '          ))}',
      '        </Fragment>',
      '      ))}',
      '    </tbody>',
      '  </table>',
      '</div>',
    ],
    detail: (fields, obj) => [
      '<dl className="grid grid-cols-[10rem_1fr] gap-x-4 gap-y-2 text-sm">',
      ...fields.flatMap((f) => [`  <dt className="text-gray-500">${th(f)}</dt>`, `  <dd className="text-gray-900">{${cellExpr(obj, f)}}</dd>`]),
      '</dl>',
    ],
    more: () => [
      '{hasNextPage ? (',
      '  <button',
      '    type="button"',
      '    className="self-center rounded-lg border border-gray-300 px-4 py-2 text-sm disabled:opacity-50"',
      '    onClick={() => fetchNextPage()}',
      '    disabled={isFetchingNextPage}',
      '  >',
      "    {isFetchingNextPage ? '불러오는 중…' : '더 보기'}",
      '  </button>',
      ') : (',
      '  <p className="text-center text-xs text-gray-500">마지막 페이지입니다.</p>',
      ')}',
    ],
    input: (label, type, value, onChange) => [
      '<label className="flex flex-col gap-1 text-sm">',
      `  <span className="text-gray-500">${jsxText(label)}</span>`,
      `  <input type="${type}" className="rounded-lg border border-gray-300 px-3 py-2" value={${value}} onChange={(e) => ${onChange}} />`,
      '</label>',
    ],
    checkbox: (label, checked, onChange) => [
      '<label className="flex items-center gap-2 text-sm">',
      `  <input type="checkbox" checked={${checked}} onChange={(e) => ${onChange}} />`,
      `  <span>${jsxText(label)}</span>`,
      '</label>',
    ],
    select: (label, value, options, blank, onChange) => [
      '<label className="flex flex-col gap-1 text-sm">',
      `  <span className="text-gray-500">${jsxText(label)}</span>`,
      `  <select className="rounded-lg border border-gray-300 px-3 py-2" value={${value}} onChange={(e) => ${onChange}}>`,
      ...(blank ? ['    <option value="">(선택 안 함)</option>'] : []),
      ...options.map((o) => `    <option value="${o.replace(/"/g, '&quot;')}">${jsxText(o)}</option>`),
      '  </select>',
      '</label>',
    ],
    submit: (label) => [
      '<button type="submit" className="self-start rounded-lg bg-blue-800 px-5 py-2 text-sm text-white disabled:opacity-50" disabled={isPending}>',
      `  {isPending ? '처리 중…' : '${label}'}`,
      '</button>',
    ],
    mutationResult: (showData) => [
      '{isError && <p className="text-sm text-red-700">실패했습니다. ({error.message})</p>}',
      '{isSuccess && <p className="text-sm text-green-700">완료했습니다.</p>}',
      ...(showData ? ['{isSuccess && <pre className="overflow-auto rounded-lg bg-gray-50 p-3 text-xs">{JSON.stringify(data, null, 2)}</pre>}'] : []),
    ],
  };
}

export function sharedUiKit(): Kit {
  const used = new Set<string>();
  const use = (n: string) => used.add(n);
  const rows = (cols: Field[], item: string) => cols.map((c) => `{ title: '${labelOf(c).replace(/'/g, "\\'")}', data: ${cellExpr(item, c)} },`);
  return {
    flavor: 'sharedui',
    used,
    loading: () => (use('Spinner'), '<div className="py-10"><Spinner addClass="w-8 h-8" /></div>'),
    message: (t) => (use('NoData'), `<NoData message="${t.replace(/"/g, '&quot;')}" addClass="py-10" />`),
    queryError: () => (
      use('NoData'),
      use('Button'),
      [
        // eslint-disable-next-line no-template-curly-in-string
        '<NoData icon="info" message={`불러오지 못했습니다. (${error.message})`} addClass="py-10">',
        '  <Button size="sm" mode="tertiary" addClass="mt-3" onClick={() => refetch()}>',
        '    다시 시도',
        '  </Button>',
        '</NoData>',
      ]
    ),
    // sharedUI Button 은 disabled 를 모양에만 쓰므로 눌림 막기는 onClick 에서
    textButton: (label, onClick, disabled) => (
      use('Button'),
      [`<Button size="xs" mode="quarter" disabled={${disabled}} onClick={${onClick}}>`, `  ${label}`, '</Button>']
    ),
    count: (jsx) => (use('StatusBadge'), `<StatusBadge tone="gray" addClass="self-start">${jsx}</StatusBadge>`),
    table: (cols, rowsExpr, _keyExpr, v = 'item') => (
      use('TableBase'),
      ['<TableBase', `  datas={${rowsExpr}.map((${v}) => ({`, '    children: [', ...ind(rows(cols, v), 6), '    ],', '  }))}', '/>']
    ),
    pagedTable: (cols, pageRows) => (
      use('TableBase'),
      ['<TableBase', `  datas={data.pages.flatMap((page) => ${pageRows}).map((item) => ({`, '    children: [', ...ind(rows(cols, 'item'), 6), '    ],', '  }))}', '/>']
    ),
    detail: (fields, obj) => (
      use('TableBase'),
      [
        '<TableBase',
        '  datas={[',
        ...fields.map((f) => `    { children: [{ title: '항목', data: '${labelOf(f).replace(/'/g, "\\'")}' }, { title: '값', data: ${cellExpr(obj, f)} }] },`),
        '  ]}',
        '/>',
      ]
    ),
    more: () => (
      use('Button'),
      [
        '{hasNextPage ? (',
        '  <Button',
        '    size="sm"',
        '    mode="tertiary"',
        '    addClass="self-center"',
        '    disabled={isFetchingNextPage}',
        '    onClick={() => {',
        '      if (!isFetchingNextPage) fetchNextPage();',
        '    }}',
        '  >',
        "    {isFetchingNextPage ? '불러오는 중…' : '더 보기'}",
        '  </Button>',
        ') : (',
        '  <p className="text-center text-xs text-gray-500">마지막 페이지입니다.</p>',
        ')}',
      ]
    ),
    input: (label, type, value, onChange) => (
      use('TextInput'),
      [
        '<label className="flex flex-col gap-1 text-sm">',
        `  <span className="text-gray-500">${jsxText(label)}</span>`,
        `  <TextInput size="sm" type="${type}" value={${value}} onChange={(e) => ${onChange}} />`,
        '</label>',
      ]
    ),
    checkbox: (label, checked, onChange) => [
      '<label className="flex items-center gap-2 text-sm">',
      `  <input type="checkbox" checked={${checked}} onChange={(e) => ${onChange}} />`,
      `  <span>${jsxText(label)}</span>`,
      '</label>',
    ],
    select: (label, value, options, blank, onChange) => [
      '<label className="flex flex-col gap-1 text-sm">',
      `  <span className="text-gray-500">${jsxText(label)}</span>`,
      `  <select className="rounded-lg border border-gray-200 px-2 py-2" value={${value}} onChange={(e) => ${onChange}}>`,
      ...(blank ? ['    <option value="">(선택 안 함)</option>'] : []),
      ...options.map((o) => `    <option value="${o.replace(/"/g, '&quot;')}">${jsxText(o)}</option>`),
      '  </select>',
      '</label>',
    ],
    submit: (label) => (
      use('Button'),
      ['<Button type="submit" size="sm" mode="primary" addClass="self-start" disabled={isPending}>', `  {isPending ? '처리 중…' : '${label}'}`, '</Button>']
    ),
    mutationResult: (showData) => (
      use('StatusBadge'),
      [
        '{isError && (',
        '  <StatusBadge tone="red" size="lg" addClass="self-start">',
        '    실패했습니다. ({error.message})',
        '  </StatusBadge>',
        ')}',
        '{isSuccess && (',
        '  <StatusBadge tone="blue" size="lg" addClass="self-start">',
        '    완료했습니다.',
        '  </StatusBadge>',
        ')}',
        ...(showData ? ['{isSuccess && <pre className="overflow-auto rounded-lg bg-gray-50 p-3 text-xs">{JSON.stringify(data, null, 2)}</pre>}'] : []),
      ]
    ),
  };
}

export const kitOf = (f: UsageFlavor): Kit => (f === 'sharedui' ? sharedUiKit() : tailwindKit());

/** sharedUI import 문 */
export function sharedUiImports(used: Set<string>, base: string): string[] {
  const root = (base.trim() || '@/shared/ui/sharedUI').replace(/\/+$/, '');
  const byFrom = new Map<string, string[]>();
  for (const n of [...used].sort()) {
    const p = SHARED_UI_PARTS[n];
    byFrom.set(p.from, [...(byFrom.get(p.from) ?? []), n]);
  }
  return [...byFrom].map(([from, names]) => `import { ${names.join(', ')} } from '${root}/${from}';`);
}
