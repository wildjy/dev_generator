/**
 * 조합 모듈 — 목록 모양(썸네일 카드 · 썸네일 줄 · 글 목록)에 공통 컴포넌트(검색 · 분류 탭 · 전체 개수 · 페이지 번호)를 골라 붙인다.
 * 부품은 UI 키트와 상관없이 sharedUI 를 가져다 쓴다
 */
import { accessExpr, analyzeScreen, type ApiInput, type ControlHint, controlPlan, ind, kitOf, listRowsExpr, listRowType, lit, pageTotalExpr, totalCountExpr, viewButton } from '@/entities/api';
import { type CustomPart, customParts } from '../../model/modules';
import type { ModuleItem } from '../../model/types';
import { fieldFor, mustText, queryLine, responseType, specOf, type Values } from '../api';
import { apiOf, rowLink } from '../bind';
import { type Ctx, hrefOf, Uses } from '../ctx';
import { addPart, usePart } from '../parts';
import { linkTarget } from '../screens';
import { COLS, metaExpr, metas } from './cards';
import { baseName } from './common';
import type { Flow } from './index';

/** 탭으로 쓸 요청 값 — 문서에 선택지가 있는 것만 (배열로 받는 값은 뺀다) */
const tabHint = (api: ApiInput): ControlHint | undefined => analyzeScreen(api).tabParams?.find((h) => h.options.length > 0 && !h.param.type.endsWith('[]'));

/** 이 API 로 쓸 수 없는 부품의 이유 */
export function partReason(api: ApiInput, part: CustomPart): string | null {
  const a = analyzeScreen(api);
  if (part === 'search') return a.whole || a.search.some((s) => s.control === 'search') ? null : '검색어를 받는 요청 값이 없습니다.';
  if (part === 'tabs') return tabHint(api) ? null : '선택지가 정해진 요청 값이 없습니다.';
  if (part === 'count') return a.whole || a.totalKey ? null : '응답에 전체 개수가 없습니다.';
  if (part === 'pages') return a.whole || a.paging === 'pages' ? null : '페이지를 나눠 주는 API 가 아닙니다.';
  return null;
}

function code(c: Ctx, m: ModuleItem, api: ApiInput, link: string | null, cols: string, name: string, path: string): string[] {
  const u = new Uses();
  const k = kitOf('sharedui');
  const a = analyzeScreen(api);
  const parts = customParts(m).filter((p) => !partReason(api, p));
  const has = (p: CustomPart) => parts.includes(p);
  const size = Math.min(Math.max(Number(m.options.count) || 10, 1), 100);
  const look = String(m.options.look ?? 'thumb');
  const spec = specOf(c, api);
  /** 전부 한 번에 주는 목록 — 찾기 · 나누기를 화면에서 한다 */
  const whole = !!a.whole;
  const paged = has('pages');

  /* 요청 */
  const as = (type: string | undefined, x: string) => (type === 'string' ? `String(${x})` : x);
  const values: Values = {};
  if (a.pageParam) values[a.pageParam.name] = as(a.pageParam.type, a.offset ? (paged ? '(page - 1) * PAGE_SIZE' : '0') : paged ? (a.pageStart === 1 ? 'page' : a.pageStart === 0 ? 'page - 1' : `page - 1 + ${a.pageStart}`) : String(a.pageStart));
  if (a.sizeParam) values[a.sizeParam.name] = as(a.sizeParam.type, 'PAGE_SIZE');
  const word = a.search.find((s) => s.control === 'search');
  const serverSearch = has('search') && !whole && !!word;
  if (serverSearch) values[word!.name] = 'keyword || undefined';
  const hint = has('tabs') ? tabHint(api)! : null;
  if (hint) values[hint.param.name] = 'tab';
  const line = queryLine(c, u, path, api, values);
  const inBody = !!hint && !!spec.bodyFields?.some((f) => f.name === hint.param.name);
  const typed = c.level >= 4 || inBody;
  const num = !!hint?.param.type.startsWith('number');
  const tabRows = hint ? [...(hint.param.required ? [] : ["  { value: undefined, label: '전체' },"]), ...controlPlan(hint, a.columns).options.map((o) => `  { value: ${num ? Number(o.value) : lit(o.value)}, label: ${lit(o.label.trim() || o.value)} },`)] : [];

  /* 행 하나 */
  const image = look === 'text' ? undefined : fieldFor(a, m, 'image');
  const title = fieldFor(a, m, 'title', [image])!;
  const text = m.options.f_text === '-' ? undefined : look === 'thumb' && !m.options.f_text ? undefined : fieldFor(a, m, 'text', [image, title]);
  const more = metas(api, [image, title, text]);
  const linkF = link ? a.fields.find((f) => f.key === link)! : null;
  const T = linkF ? responseType(c, u, path, api) : '';
  if (linkF) u.def('next/link', 'Link');
  const metaOf = (x: (typeof more)[number]) => {
    const e = metaExpr(x);
    if (x.role !== 'status' || x.f.shape.kind !== 'prim' || x.f.shape.t !== 'string') return `<span>{${e}}</span>`.replace("}원{''}", '}원');
    k.used.add('StatusBadge');
    const badge = `<StatusBadge tone="gray">{${accessExpr('row', x.f)}}</StatusBadge>`;
    return x.f.nullable ? `{${accessExpr('row', x.f)} && ${badge}}` : badge;
  };
  const img = (cls: string) => (image ? [`{${accessExpr('row', image)} ? <img src={${accessExpr('row', image)}} alt="" loading="lazy" className="${cls} bg-gray-100 object-cover" /> : <div aria-hidden className="${cls} bg-gray-100" />}`] : []);
  const head = `<p className="${look === 'text' ? 'min-w-0 flex-1 truncate' : 'line-clamp-2 break-words'} text-sm font-semibold text-gray-900">{${mustText(title)}}</p>`;
  const sub = text ? [`<p className="${look === 'text' ? 'hidden min-w-0 flex-1 truncate md:block' : 'line-clamp-2'} text-xs text-gray-600">{${accessExpr('row', text)}}</p>`] : [];
  const meta = (cls: string) => (more.length ? [`<p className="${cls} flex flex-wrap items-center gap-x-2 text-xs text-gray-500">`, ...more.map((x) => `  ${metaOf(x)}`), '</p>'] : []);
  const inner = look === 'text' ? [head, ...sub, ...meta('shrink-0')] : [...img(look === 'row' ? 'h-20 w-28 shrink-0 rounded-md md:h-24 md:w-36' : 'aspect-[4/3] w-full'), `<div className="flex min-w-0 flex-1 flex-col gap-1${look === 'row' ? '' : ' p-3'}">`, ...ind([head, ...sub, ...meta(look === 'row' ? '' : 'mt-auto')], 2), '</div>'].map((l) => l.replace('className=" ', 'className="'));
  const box = { thumb: 'flex h-full flex-col overflow-hidden rounded-lg border border-gray-200 bg-white', row: 'flex gap-3 py-3', text: 'flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1 py-2' }[look] ?? '';
  const id = linkF && accessExpr('row', linkF);
  const idType = linkF ? `NonNullable<Row[${JSON.stringify(linkF.path[0].key).replace(/"/g, "'")}]>` : '';
  const row = linkF ? [`<Link href={${linkF.nullable ? `${id} == null ? '#' : hrefOf(${id})` : `hrefOf(${id})`}} className="${box} ${look === 'thumb' ? 'hover:border-blue-700' : 'hover:bg-gray-50'}">`, ...ind(inner, 2), '</Link>'] : [`<div className="${box}">`, ...ind(inner, 2), '</div>'];
  const idF = a.idKey ? a.fields.find((f) => f.key === a.idKey) : undefined;
  const key = idF ? accessExpr('row', idF) : 'index';
  const index = !idF || !!a.idOptional;
  const list = [
    `<ul className="${look === 'thumb' ? `grid gap-3 ${cols}` : 'divide-y divide-gray-200 border-y border-gray-200'}">`,
    `  {shown.map((row${index ? ', index' : ''}) => (`,
    `    <li key={${idF && a.idOptional ? `${key} ?? index` : key}} className="min-w-0">`,
    ...ind(row, 6),
    '    </li>',
    '  ))}',
    '</ul>',
  ];

  /* 부품 — 고른 차례대로 */
  const ui = { kit: 'sharedui' as const, used: k.used };
  const JSX: Record<CustomPart, () => string[]> = {
    search: () => {
      k.used.add('TextInput');
      return [
        '<form',
        '  role="search"',
        '  className="flex items-center gap-2"',
        '  onSubmit={(e) => {',
        '    e.preventDefault();',
        '    setKeyword(word.trim());',
        ...(paged ? ['    setPage(1);'] : []),
        '  }}',
        '>',
        '  <div className="min-w-0 flex-1 md:max-w-sm">',
        '    <TextInput size="sm" type="text" aria-label="검색어" placeholder="검색어" value={word} onChange={(e) => setWord(e.target.value)} />',
        '  </div>',
        ...ind(viewButton(ui, '검색', { submit: true, primary: true }), 2),
        '</form>',
      ];
    },
    tabs: () => k.tabs('TABS', 'tab', paged ? 'changeTab' : 'setTab'),
    count: () => [`{data && ${k.count(`전체 {${whole ? 'found.length' : totalCountExpr(a, 'data', '0')}}개`)}}`],
    list: () => [`{isLoading && ${k.loading()}}`, '{isError && (', ...ind(k.queryError(), 2), ')}', '{data &&', '  (shown.length ? (', ...ind(list, 4), '  ) : (', `    ${k.message('보일 내용이 없습니다.')}`, '  ))}'],
    pages: () => ['{totalPages > 1 && (', ...ind(k.pagination(whole ? 'current' : 'page', 'totalPages', (to) => `setPage(${to})`), 2), ')}'],
  };
  const body = parts.flatMap((p) => JSX[p]());
  k.used.forEach((x) => u.shared.add(x));
  if (has('search') || hint || paged) u.react('useState');
  const needSize = !!a.sizeParam || paged || whole;
  const rows = listRowsExpr(a, 'data');
  const titleOf = mustText(title);
  return [
    `'use client';`,
    '',
    ...u.lines(c.sharedUi),
    '',
    ...(needSize ? ['/** 한 페이지 개수 */', `const PAGE_SIZE = ${size};`, ''] : []),
    ...(hint ? [`/** 분류 탭 — 고른 값을 ${hint.param.name} 로 보낸다 */`, `const TABS${typed ? '' : `: { value: ${num ? 'number' : 'string'}${hint.param.required ? '' : ' | undefined'}; label: string }[]`} = [`, ...tabRows, `]${typed ? ' as const' : ''};`, ...(typed ? ["type TabValue = (typeof TABS)[number]['value'];"] : []), ''] : []),
    ...(linkF ? [`type Row = ${listRowType(a, T)};`, `export interface ${name}Props {`, '  /** 항목을 누르면 갈 주소 */', `  hrefOf: (id: ${idType}) => string;`, '}', ''] : []),
    `/** ${api.description.trim() || baseName(api)} — ${parts.map((p) => ({ search: '검색', tabs: '분류 탭', count: '전체 개수', list: { thumb: '썸네일 카드', row: '썸네일 목록', text: '글 목록' }[look] ?? '목록', pages: '페이지 번호' })[p]).join(' · ')} */`.replace(/\*\/(?=.)/g, '* /'),
    `export function ${name}(${linkF ? `{ hrefOf }: ${name}Props` : ''}) {`,
    ...(paged ? ['  const [page, setPage] = useState(1);'] : []),
    ...(has('search') ? ['  /** 적는 중인 글자 · 찾는 글자 */', "  const [word, setWord] = useState('');", "  const [keyword, setKeyword] = useState('');"] : []),
    ...(hint ? [`  const [tab, setTab] = useState${typed ? '<TabValue>' : ''}(TABS[0].value);`] : []),
    ...(hint && paged ? [`  const changeTab = (value: ${typed ? 'TabValue' : "(typeof TABS)[number]['value']"}) => {`, '    setTab(value);', '    setPage(1);', '  };'] : []),
    `  ${line}`,
    ...(whole
      ? [
          `  const found = ${has('search') ? `(data ? ${rows} : []).filter((row) => ${titleOf.includes('??') ? `(${titleOf})` : titleOf}.toLowerCase().includes(keyword.toLowerCase()))` : `data ? ${rows} : []`};`,
          ...(paged ? ['  const totalPages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));', '  // 행이 줄어 지금 페이지가 없어지면 마지막 페이지로', '  const current = Math.min(page, totalPages);', '  const shown = found.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);'] : ['  const shown = found.slice(0, PAGE_SIZE);']),
        ]
      : [`  const shown = data ? ${rows} : [];`, ...(paged ? ['  // 불러오는 동안에는 지금 페이지까지만 보인다', `  const totalPages = data ? ${pageTotalExpr(a, { rows: 'shown', shown: 'page', size })} : page;`] : [])]),
    '  return (',
    '    <div className="flex min-w-0 flex-col gap-3">',
    ...ind(body, 6),
    '    </div>',
    '  );',
    '}',
  ];
}

export const custom: Flow = (e, m, width) => {
  const { c } = e;
  const api = apiOf(c.v, m);
  if (!api) return [];
  const to = linkTarget(c.v, e.p.page, m);
  const link = to ? (rowLink(api, to.api, to.param)?.field ?? null) : null;
  const want = Number(m.options.cols) || 4;
  const cols = COLS[width < 4 ? '1' : String(width <= 6 ? Math.min(want, 2) : want)] ?? COLS['4'];
  const part = addPart(c, { base: `${baseName(api)}Board`, domain: api.domain.trim() || 'site', types: link ? ['{N}Props'] : [] }, (name, path) => code(c, m, api, link, cols, name, path));
  return [`<${usePart(e, part)}${link ? ` hrefOf={(id) => ${hrefOf(c, m.after.to, e.path, e.u, 'id')}}` : ''} />`];
};
