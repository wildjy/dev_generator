/** 카드 목록 — 홈의 "추천 상품" · "새 소식". N개만 보이고 더 보기로 이동 */
import { accessExpr, analyzeScreen, type ApiInput, type FieldAccess, type FieldRole, ind, kitOf, listRowsExpr, listRowType, roleOf } from '@/entities/api';
import type { ModuleItem } from '../../model/types';
import { fieldFor, mustText, queryLine, responseType } from '../api';
import { apiOf } from '../bind';
import { type Ctx, hrefOf, pageById, Uses } from '../ctx';
import { addPart, usePart } from '../parts';
import { goButton } from '../render';
import { linkTarget } from '../screens';
import { rowLink } from '../bind';
import { baseName, firstPage, stateLines } from './common';
import type { Flow } from './index';

export const COLS: Record<string, string> = { '2': 'grid-cols-2', '3': 'grid-cols-2 md:grid-cols-3', '4': 'grid-cols-2 lg:grid-cols-4', '1': 'grid-cols-1' };

/** 카드 아래의 작은 값 — 금액 · 날짜 · 숫자 순으로 둘까지 */
export function metas(api: ApiInput, taken: (FieldAccess | undefined)[]): { f: FieldAccess; role: FieldRole }[] {
  const a = analyzeScreen(api);
  const rank: FieldRole[] = ['money', 'date', 'status', 'number'];
  return a.fields
    .filter((f) => f.path.length === 1 && f.shape.kind === 'prim' && f.shape.t !== 'boolean' && !taken.includes(f) && f.key !== a.idKey)
    .map((f) => ({ f, role: roleOf(f.key, f.shape).role }))
    .filter((x) => rank.includes(x.role))
    .sort((x, y) => rank.indexOf(x.role) - rank.indexOf(y.role))
    .slice(0, 2);
}
export const metaExpr = ({ f, role }: { f: FieldAccess; role: FieldRole }) => {
  const e = accessExpr('row', f);
  const q = f.nullable ? '?.' : '.';
  if (f.shape.kind === 'prim' && f.shape.t === 'number') return `${e}${q}toLocaleString('ko-KR')${role === 'money' ? "}원{''" : ''}`;
  return role === 'date' ? `${e}${q}slice(0, 10)` : e;
};

function code(c: Ctx, m: ModuleItem, api: ApiInput, link: string | null, cols: string, name: string, path: string): string[] {
  const u = new Uses();
  const k = kitOf(c.kit);
  const a = analyzeScreen(api);
  const image = fieldFor(a, m, 'image');
  const title = fieldFor(a, m, 'title', [image])!;
  const text = m.options.f_text ? fieldFor(a, m, 'text', [image, title]) : undefined;
  const more = metas(api, [image, title, text]);
  const linkF = link ? a.fields.find((f) => f.key === link)! : null;
  const state = stateLines(k);
  const empty = k.message('보일 내용이 없습니다.');
  const line = queryLine(c, u, path, api, firstPage(api, 'COUNT'));
  k.used.forEach((x) => u.shared.add(x));
  const T = linkF ? responseType(c, u, path, api) : '';
  if (linkF) u.def('next/link', 'Link');
  const key = a.idKey ? accessExpr('row', a.fields.find((f) => f.key === a.idKey)!) : 'index';
  const index = key === 'index' || a.idOptional;
  const body = [
    ...(image ? [`{${accessExpr('row', image)} ? <img src={${accessExpr('row', image)}} alt="" loading="lazy" className="aspect-[4/3] w-full bg-gray-100 object-cover" /> : <div aria-hidden className="aspect-[4/3] w-full bg-gray-100" />}`] : []),
    '<div className="flex min-w-0 flex-1 flex-col gap-1 p-3">',
    `  <p className="line-clamp-2 break-words text-sm font-semibold text-gray-900">{${mustText(title)}}</p>`,
    ...(text ? [`  <p className="line-clamp-2 text-xs text-gray-600">{${accessExpr('row', text)}}</p>`] : []),
    ...(more.length ? ['  <p className="mt-auto flex flex-wrap gap-x-2 text-xs text-gray-500">', ...more.map((x) => `    <span>{${metaExpr(x)}}</span>`), '  </p>'] : []),
    '</div>',
  ].map((l) => l.replace("}원{''}", '}원'));
  const box = 'flex h-full flex-col overflow-hidden rounded-lg border border-gray-200 bg-white';
  const idExpr = linkF && accessExpr('row', linkF);
  const idType = linkF ? `NonNullable<Row[${JSON.stringify(linkF.path[0].key).replace(/"/g, "'")}]>` : '';
  const card = linkF
    ? linkF.nullable
      ? [`<Link href={${idExpr} == null ? '#' : hrefOf(${idExpr})} className="${box} hover:border-blue-700">`, ...ind(body, 2), '</Link>']
      : [`<Link href={hrefOf(${idExpr})} className="${box} hover:border-blue-700">`, ...ind(body, 2), '</Link>']
    : [`<div className="${box}">`, ...ind(body, 2), '</div>'];
  return [
    `'use client';`,
    '',
    ...u.lines(c.sharedUi),
    '',
    '/** 보일 개수 */',
    `const COUNT = ${count(m)};`,
    ...(linkF ? ['', `type Row = ${listRowType(a, `${T}`)};`, `export interface ${name}Props {`, '  /** 카드를 누르면 갈 주소 */', `  hrefOf: (id: ${idType}) => string;`, '}'] : []),
    '',
    `/** ${api.description.trim() || baseName(api)} — 앞의 것 몇 개만 카드로 */`,
    `export function ${name}(${linkF ? `{ hrefOf }: ${name}Props` : ''}) {`,
    `  ${line}`,
    ...ind(state, 2),
    '  if (!data) return null;',
    `  const rows = ${listRowsExpr(a, 'data')}.slice(0, COUNT);`,
    `  if (!rows.length) return ${empty};`,
    '  return (',
    `    <ul className="grid gap-3 ${cols}">`,
    `      {rows.map((row${index ? ', index' : ''}) => (`,
    `        <li key={${a.idOptional && a.idKey ? `${key} ?? index` : key}} className="min-w-0">`,
    ...ind(card, 10),
    '        </li>',
    '      ))}',
    '    </ul>',
    '  );',
    '}',
  ];
}
const count = (m: ModuleItem) => Math.min(Math.max(Number(m.options.count) || 4, 1), 24);

export const cards: Flow = (e, m, width) => {
  const { c } = e;
  const api = apiOf(c.v, m);
  if (!api) return [];
  const to = linkTarget(c.v, e.p.page, m);
  const link = to ? (rowLink(api, to.api, to.param)?.field ?? null) : null;
  const want = Number(m.options.cols) || 4;
  const cols = COLS[width < 4 ? '1' : String(width <= 6 ? Math.min(want, 2) : want)] ?? COLS['4'];
  const part = addPart(c, { base: `${baseName(api)}Cards`, domain: api.domain.trim() || 'site', types: link ? ['{N}Props'] : [] }, (name, path) => code(c, m, api, link, cols, name, path));
  const more = String(m.options.morePage ?? '');
  const jsx = [`<${usePart(e, part)}${link ? ` hrefOf={(id) => ${hrefOf(c, m.after.to, e.path, e.u, 'id')}}` : ''} />`];
  return pageById(c, more) ? [...jsx, '<div className="flex justify-end">', ...ind(goButton(e, '더 보기', more), 2), '</div>'] : jsx;
};
