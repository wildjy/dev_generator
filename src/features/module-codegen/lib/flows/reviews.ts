/** 댓글 · 리뷰 — 쓰기(폼 화면) + 목록(더 보기 · 페이지) + 지우기 */
import { accessExpr, analyzeScreen, type ApiInput, confirmPopup, ind, kitOf, listRowsExpr, listRowType, propKey, viewButton } from '@/entities/api';
import type { ModuleItem } from '../../model/types';
import { fieldFor, infiniteLine, mustText, mutation, queryLine, responseType, specOf } from '../api';
import { apiOf, itemKeys } from '../bind';
import { type Ctx, Uses } from '../ctx';
import { addPart, usePart } from '../parts';
import { formTag, itemValue, valueFor, whenPicked } from '../render';
import { sideForm } from '../screens';
import { baseName, firstPage, stateLines } from './common';
import type { Flow } from './index';

const MINE = /^(is_?)?(mine|my|owner|own|deletable|removable)$|^can(Delete|Remove|Edit)$/i;

/** 지우는 API 의 경로 값 → 어디서 오는지 (목록과 같은 이름은 화면이 받은 값, 나머지 하나는 행) */
export function removeArgs(list: ApiInput, remove: ApiInput): { name: string; from: 'prop' | 'row'; num: boolean }[] {
  const up = new Set(itemKeys(list).map((k) => k.key));
  return itemKeys(remove).map((k) => ({ name: k.key, from: up.has(k.key) ? 'prop' : 'row', num: k.num }));
}

function code(c: Ctx, m: ModuleItem, api: ApiInput, remove: ApiInput | null, name: string, path: string): string[] {
  const u = new Uses();
  const k = kitOf(c.kit);
  const ui = { kit: c.kit, used: u.shared };
  const a = analyzeScreen(api);
  const s = specOf(c, api);
  const keys = itemKeys(api);
  const size = Math.min(Math.max(Number(m.options.count) || 5, 1), 50);
  /** 이어 보기를 끄면 앞의 몇 개만 */
  const on = m.options.more !== false;
  const endless = on && c.level >= 2 && !!s.infinite;
  const paged = on && !endless && !!a.pageParam;
  const grow = on && !endless && !paged && !!a.whole;
  const f = (spot: string, taken: Parameters<typeof fieldFor>[3] = []) => fieldFor(a, m, spot, taken);
  const writer = f('writer');
  const rating = f('rating');
  const date = f('date');
  const text = f('text', [writer, date]) ?? f('title', [writer, date])!;
  const mine = a.fields.find((x) => x.path.length === 1 && x.shape.kind === 'prim' && x.shape.t === 'boolean' && MINE.test(x.key));
  const id = a.idKey ? a.fields.find((x) => x.key === a.idKey) : undefined;
  const values = { ...firstPage(api, 'SIZE'), ...Object.fromEntries(keys.map((x) => [x.key, x.key])) };
  if (paged) values[a.pageParam!.name] = a.pageParam!.type === 'string' ? 'String(page)' : a.offset ? '(page - 1) * SIZE' : a.pageStart === 0 ? 'page - 1' : 'page';
  const line = endless ? infiniteLine(c, u, path, api, values) : queryLine(c, u, path, api, values);
  const T = remove ? responseType(c, u, path, api) : '';
  const state = stateLines(k);
  if (paged || grow || remove) u.react('useState');
  const del = remove ? mutation(c, u, path, remove, 'remove') : null;
  const args = remove ? removeArgs(api, remove) : [];
  const rowId = id ? accessExpr('target', id) : '';
  const rowIsNum = id?.shape.kind === 'prim' && id.shape.t === 'number';
  const delArgs = del?.args(Object.fromEntries(args.map((x) => [x.name, x.from === 'prop' ? x.name : x.num === rowIsNum ? rowId : `${x.num ? 'Number' : 'String'}(${rowId})`])));
  const rows = listRowsExpr(a, 'p');
  const own = listRowsExpr(a, 'data');
  const total = a.totalKey ? `${a.metaKey ? `data.${a.metaKey}${a.metaOptional ? '?' : ''}.` : 'data.'}${a.totalKey}` : null;
  const pages = total && !a.totalOptional && !a.metaOptional ? `Math.max(1, Math.ceil(${total} / SIZE))` : 'rows.length < SIZE ? page : page + 1';
  const popup = remove
    ? confirmPopup(ui, { title: '글 지우기', text: '지운 글은 되돌릴 수 없습니다. 지울까요?', error: '{remove.error && <p role="alert" className="mt-2 text-sm text-red-600">{remove.error.message}</p>}', label: '지우기', run: 'erase' })
    : [];
  const more = endless
    ? k.more().slice(0, -3)
    : grow
      ? ['{rows.length > shown && (', ...ind(viewButton(ui, '더 보기', { onClick: '() => setShown(shown + SIZE)', wide: true }), 2), ')}']
      : paged
        ? k.pagination('page', 'pages', (to) => `setPage(${to})`, !total)
        : [];
  const endlessMore = endless ? [...more, ') : null}'] : more;
  k.used.forEach((x) => u.shared.add(x));
  const index = !id || a.idOptional;
  const can = mine ? `${accessExpr('row', mine)} && ` : '';
  return [
    `'use client';`,
    '',
    ...u.lines(c.sharedUi),
    '',
    '/** 한 번에 보일 개수 */',
    `const SIZE = ${size};`,
    ...(remove ? ['', `type Row = ${listRowType(a, T)};`] : []),
    ...(keys.length ? ['', `export interface ${name}Props {`, ...keys.map((x) => `  ${propKey(x.key)}: ${x.num ? 'number' : 'string'};`), '}'] : []),
    '',
    `/** ${(api.description.trim() || '댓글').replace(/\*\//g, '')} — ${endless ? '더 보기로 이어서' : paged ? '페이지 번호로' : '앞에서부터'} 보이고${remove ? (mine ? ' 내 글은 지울 수 있다' : ' 지울 수 있다') : ''} */`,
    `export function ${name}(${keys.length ? `{ ${keys.map((x) => x.key).join(', ')} }: ${name}Props` : ''}) {`,
    ...(paged ? ['  const [page, setPage] = useState(1);'] : []),
    ...(grow ? ['  const [shown, setShown] = useState(SIZE);'] : []),
    `  ${line}`,
    ...(remove
      ? [
          '  /** 지울지 묻고 있는 글 */',
          '  const [target, setTarget] = useState<Row | null>(null);',
          `  ${del!.line}`,
          '  const { isPending } = remove;',
          '  const close = () => {',
          '    if (!isPending) setTarget(null);',
          '  };',
          '  const erase = () => {',
          `    if (!target${id?.nullable ? ` || ${rowId} == null` : ''}) return;`,
          `    remove.mutate(${delArgs}, {`,
          '      onSuccess: () => {',
          '        setTarget(null);',
          ...(c.level === 1 ? ['        refetch();'] : []),
          '      },',
          '    });',
          '  };',
        ]
      : []),
    ...ind(endless ? state.map((l) => (l === 'if (isError)' ? 'if (isError && !data)' : l)) : state, 2),
    '  if (!data) return null;',
    `  const rows = ${endless ? `data.pages.flatMap((p) => ${rows})` : own};`,
    ...(paged ? [`  const pages = ${pages};`] : []),
    `  if (!rows.length${paged ? ' && page === 1' : ''}) return ${k.message('아직 글이 없습니다. 첫 글을 남겨 보세요.')};`,
    '  return (',
    '    <div className="flex min-w-0 flex-col gap-3">',
    '      <ul className="divide-y divide-gray-200 border-y border-gray-200">',
    `        {rows${grow ? '.slice(0, shown)' : on ? '' : '.slice(0, SIZE)'}.map((row${index ? ', index' : ''}) => (`,
    `          <li key={${id ? `${accessExpr('row', id)}${a.idOptional ? ' ?? index' : ''}` : 'index'}} className="flex flex-col gap-1.5 py-3">`,
    '            <div className="flex min-w-0 flex-wrap items-center gap-x-2 text-xs text-gray-500">',
    ...(writer ? [`              <b className="text-sm text-gray-900">{${mustText(writer)}}</b>`] : []),
    ...(rating ? [rating.nullable ? `              {${accessExpr('row', rating)} != null && <span aria-label={\`5점 중 \${${accessExpr('row', rating)}}점\`} className="text-amber-700">★ {${accessExpr('row', rating)}}</span>}` : `              <span aria-label={\`5점 중 \${${accessExpr('row', rating)}}점\`} className="text-amber-700">★ {${accessExpr('row', rating)}}</span>`] : []),
    ...(date ? [`              <span>{${accessExpr('row', date)}${date.nullable ? '?' : ''}.slice(0, 10)}</span>`] : []),
    ...(remove
      ? [
          `              {${can}(`,
          `                <button type="button" onClick={() => (remove.reset(), setTarget(row))} className="ml-auto h-11 px-1 underline md:h-8">`,
          '                  지우기',
          '                </button>',
          '              )}',
        ].map((l, i, all) => (can ? l : i === 0 || i === all.length - 1 ? '' : l.slice(2))).filter(Boolean)
      : []),
    '            </div>',
    `            <p className="whitespace-pre-line break-words text-sm text-gray-700">{${mustText(text)}}</p>`,
    '          </li>',
    '        ))}',
    '      </ul>',
    ...ind(endlessMore, 6),
    ...(remove ? ['      {target && (', ...ind(popup, 8), '      )}'] : []),
    '    </div>',
    '  );',
    '}',
  ];
}

export const reviews: Flow = (e, m) => {
  const { c } = e;
  const api = apiOf(c.v, m);
  if (!api) return [];
  const remove = apiOf(c.v, m, 'remove');
  const part = addPart(c, { base: `${baseName(api)}Comments`, domain: api.domain.trim() || 'site', types: itemKeys(api).length ? ['{N}Props'] : [] }, (name, path) => code(c, m, api, remove, name, path));
  const key = itemKeys(api)[0];
  const id = key && valueFor(e, m, key.num);
  const form = sideForm(c.v, m, 'create');
  // L1 은 변경 뒤에 조회를 다시 부르는 훅이 없다 — 목록을 새로 그려 다시 불러온다
  let round = '';
  if (form && c.level === 1) {
    round = e.state.some((l) => l.startsWith('const [written')) ? `written${e.state.length}` : 'written';
    e.u.react('useState');
    e.state.push(`const [${round}, set${round[0].toUpperCase()}${round.slice(1)}] = useState(0);`);
  }
  const list = `<${usePart(e, part)}${round ? ` key={${round}}` : ''}${id ? ` ${key.key}={${id}}` : ''} />`;
  // 다른 항목을 고르면 1쪽부터 새로 그린다
  const picked = itemValue(e, m)?.picked ?? null;
  const shown = picked && !round ? list.replace(' />', ` key={${picked}} />`) : list;
  if (!form) return whenPicked(picked, [shown], false);
  return whenPicked(picked, ['<div className="rounded-lg border border-gray-200 p-3 md:p-4">', ...ind(formTag(e, m, form, round ? [`set${round[0].toUpperCase()}${round.slice(1)}((n) => n + 1)`] : []), 2), '</div>', shown], true);
};
