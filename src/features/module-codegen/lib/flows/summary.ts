/**
 * 요약 카드 · 그래프 — 숫자 카드는 3단계 요약 화면, 응답 안의 목록(이름 + 숫자)은 그래프로.
 * 패키지 없이 막대로만 그리고 값은 모두 글자로도 적는다 (색 · 길이만으로 구별하지 않게)
 */
import { accessExpr, analyzeScreen, type ApiInput, ind, kitOf, prop } from '@/entities/api';
import type { ModuleItem } from '../../model/types';
import { mustText, queryLine } from '../api';
import { apiOf } from '../bind';
import { type Ctx, Uses } from '../ctx';
import { addPart, usePart } from '../parts';
import { renderScreen } from '../render';
import { chartsOf } from '../screens';
import { baseName, stateLines } from './common';
import type { Flow } from './index';

/** 비율 막대의 색 — 이 차례로 이웃해도 색각 이상에서 구별된다 (밝은 색은 옆에 이름 · 값을 적어 보완) */
const SERIES = ['bg-[#257de0]', 'bg-[#f47230]', 'bg-[#00b894]', 'bg-[#f2a600]', 'bg-[#ee7fac]'];

const BARS = [
  '',
  '/** 가로 막대 — 이름마다 길이로 견준다 */',
  'function Bars({ items }: { items: Datum[] }) {',
  '  const max = Math.max(...items.map((x) => x.value), 1);',
  '  return (',
  '    <ul className="flex flex-col gap-2.5">',
  '      {items.map((x, i) => (',
  '        <li key={i} className="grid grid-cols-[minmax(0,6rem)_minmax(0,1fr)_auto] items-center gap-2 text-sm">',
  '          <span className="truncate text-gray-700" title={x.label}>{x.label}</span>',
  '          <span aria-hidden className="block h-3">',
  '            <span className="block h-full rounded-r bg-[#257de0]" style={{ width: `${(Math.max(x.value, 0) / max) * 100}%` }} />',
  '          </span>',
  '          <span className="tabular-nums text-gray-900">{x.text}</span>',
  '        </li>',
  '      ))}',
  '    </ul>',
  '  );',
  '}',
];
const COLUMNS = [
  '',
  '/** 세로 막대 — 날짜 순서로. 값은 막대에 올리거나 초점을 두면 보이고, 가장 큰 값은 늘 적는다 */',
  'function Columns({ items }: { items: Datum[] }) {',
  '  const max = Math.max(...items.map((x) => x.value), 1);',
  '  const top = items.findIndex((x) => x.value === max);',
  '  return (',
  '    <div className="scrollbar-thin overflow-x-auto pt-6">',
  '      <ul className="flex h-40 min-w-full items-stretch gap-0.5 border-b border-gray-300">',
  '        {items.map((x, i) => (',
  '          <li key={i} tabIndex={0} aria-label={`${x.label} ${x.text}`} className="group relative flex min-w-7 flex-1 items-end justify-center focus:outline-none">',
  '            <span className="w-full max-w-6 rounded-t bg-[#257de0] group-hover:opacity-80 group-focus:opacity-80" style={{ height: `${(Math.max(x.value, 0) / max) * 100}%` }} />',
  "            <span className={`pointer-events-none absolute z-10 -top-6 whitespace-nowrap rounded bg-white px-1 text-xs tabular-nums text-gray-900 group-hover:block group-focus:block ${i === 0 ? 'left-0' : i === items.length - 1 ? 'right-0' : ''} ${i === top ? 'block' : 'hidden'}`}>{x.text}</span>",
  '          </li>',
  '        ))}',
  '      </ul>',
  '      <ul aria-hidden className="flex min-w-full gap-0.5 pt-1 text-center text-2xs text-gray-500">',
  '        {items.map((x, i) => (',
  '          <li key={i} className="min-w-7 flex-1 whitespace-nowrap">{x.short}</li>',
  '        ))}',
  '      </ul>',
  '    </div>',
  '  );',
  '}',
];
const SHARE = [
  '',
  '/** 색 — 앞에서부터 차례로. 다섯 개를 넘는 나머지는 "기타" 하나로 */',
  `const COLORS = [${SERIES.map((x) => `'${x}'`).join(', ')}, 'bg-gray-400'];`,
  '',
  '/** 비율 막대 — 전체에서 차지하는 몫 */',
  'function Share({ items, format }: { items: Datum[]; format: (n: number) => string }) {',
  '  const rest = items.slice(5).reduce((n, x) => n + x.value, 0);',
  "  const parts = items.length > 6 ? [...items.slice(0, 5), { label: '기타', short: '기타', value: rest, text: format(rest) }] : items;",
  '  const total = parts.reduce((n, x) => n + Math.max(x.value, 0), 0) || 1;',
  '  const percent = (n: number) => Math.round((Math.max(n, 0) / total) * 100);',
  '  return (',
  '    <div className="flex flex-col gap-3">',
  '      <div aria-hidden className="flex h-6 gap-0.5 overflow-hidden rounded">',
  '        {parts.map((x, i) => (',
  '          <span key={i} className={COLORS[i]} style={{ width: `${(Math.max(x.value, 0) / total) * 100}%` }} />',
  '        ))}',
  '      </div>',
  '      <ul className="flex flex-col gap-1.5 text-sm">',
  '        {parts.map((x, i) => (',
  '          <li key={i} className="flex items-center gap-2">',
  '            <span aria-hidden className={`h-3 w-3 shrink-0 rounded-sm ${COLORS[i]}`} />',
  '            <span className="min-w-0 flex-1 truncate text-gray-700">{x.label}</span>',
  '            <span className="tabular-nums text-gray-900">{x.text}</span>',
  '            <span className="w-10 text-right tabular-nums text-gray-500">{percent(x.value)}%</span>',
  '          </li>',
  '        ))}',
  '      </ul>',
  '    </div>',
  '  );',
  '}',
];

function code(c: Ctx, m: ModuleItem, api: ApiInput, name: string, path: string): string[] {
  const u = new Uses();
  const k = kitOf(c.kit);
  const plans = chartsOf(api, m);
  const a = analyzeScreen(api);
  const line = queryLine(c, u, path, api);
  const state = stateLines(k);
  const empty = k.message('그래프로 보일 값이 없습니다.');
  k.used.forEach((x) => u.shared.add(x));
  const has = (l: string) => plans.some((p) => p.look === l);
  const boxes = plans.flatMap((p) => {
    const f = a.fields.find((x) => x.key === p.key)!;
    const list = f.nullable ? `(${prop('data', p.key)} ?? [])` : prop('data', p.key);
    const label = mustText(p.label);
    const items = `${list}.map((row) => datum(${label}, ${accessExpr('row', p.value)}${p.value.nullable ? ' ?? 0' : ''}${p.money ? ", '원'" : ''}))`;
    const el = p.look === 'share' ? `<Share items={items} format={(n) => \`\${n.toLocaleString('ko-KR')}${p.money ? '원' : ''}\`} />` : p.look === 'columns' ? '<Columns items={items} />' : '<Bars items={items} />';
    return [`<Box title=${JSON.stringify(p.title.replace(/["<>{}]/g, ''))} items={${items}}>`, `  {(items) => ${el}}`, '</Box>'];
  });
  u.type('react', 'ReactNode');
  return [
    `'use client';`,
    '',
    ...u.lines(c.sharedUi),
    '',
    'interface Datum {',
    '  label: string;',
    '  /** 축에 적을 짧은 글자 — 날짜는 월/일 */',
    '  short: string;',
    '  value: number;',
    '  /** 값을 적은 글자 */',
    '  text: string;',
    '}',
    `const datum = (label: string, value: number, unit = ''): Datum => ({`,
    '  label: /^\\d{4}-\\d{2}-\\d{2}/.test(label) ? label.slice(0, 10) : label,',
    "  short: /^\\d{4}-\\d{2}-\\d{2}/.test(label) ? label.slice(5, 10).replace('-', '/') : label,",
    '  value,',
    "  text: `${value.toLocaleString('ko-KR')}${unit}`,",
    '});',
    '',
    `/** ${(api.description.trim() || '요약').replace(/\*\//g, '')} — 그래프 ${plans.length}개 */`,
    `export function ${name}() {`,
    `  ${line}`,
    ...ind(state, 2),
    '  if (!data) return null;',
    '  return (',
    `    <div className="grid min-w-0 gap-4${plans.length > 1 ? ' md:grid-cols-2' : ''}">`,
    ...ind(boxes, 6),
    '    </div>',
    '  );',
    '}',
    '',
    'function Box({ title, items, children }: { title: string; items: Datum[]; children: (items: Datum[]) => ReactNode }) {',
    '  return (',
    '    <section className="flex min-w-0 flex-col gap-3 rounded-lg border border-gray-200 p-4">',
    '      <h3 className="text-sm font-semibold text-gray-900">{title}</h3>',
    `      {items.length ? children(items) : ${empty}}`,
    '    </section>',
    '  );',
    '}',
    ...(has('bars') ? BARS : []),
    ...(has('columns') ? COLUMNS : []),
    ...(has('share') ? SHARE : []),
  ];
}

export const summary: Flow = (e, m) => {
  const api = apiOf(e.c.v, m);
  if (!api) return [];
  const cards = m.options.cards === false ? [] : renderScreen(e, m);
  if (!chartsOf(api, m).length) return cards.length ? cards : renderScreen(e, m);
  const part = addPart(e.c, { base: `${baseName(api)}Charts`, domain: api.domain.trim() || 'site' }, (name, path) => code(e.c, m, api, name, path));
  return [...cards, `<${usePart(e, part)} />`];
};
