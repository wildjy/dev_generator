/** 내용 탭 — 탭마다 안에 든 모듈. 고른 탭의 것만 그려 다른 탭의 조회는 열 때 나간다 */
import { contentConst, ind, jsxText, kitOf, lit } from '@/entities/api';
import { renderItem } from '../render';
import type { Flow } from './index';

export const tabs: Flow = (e, m, width) => {
  const list = m.tabs ?? [];
  if (!list.length) return [];
  const n = e.state.filter((l) => l.startsWith('const [tab')).length;
  const name = n ? `tab${n + 1}` : 'tab';
  const set = `set${name[0].toUpperCase()}${name.slice(1)}`;
  const id = (i: number) => `tab${i + 1}`;
  const rows = contentConst(e.consts, 'TABS', `${m.title.trim() || '내용'} 탭`, list.map((t, i) => `{ value: ${lit(id(i))}, label: ${lit(t.label.trim())} }`));
  e.u.react('useState');
  e.state.push(`const [${name}, ${set}] = useState('${id(0)}');`);
  const k = kitOf(e.c.kit);
  const bar = k.tabs(rows, name, set);
  k.used.forEach((x) => e.u.shared.add(x));
  return [
    '<div className="scrollbar-thin overflow-x-auto">',
    ...ind(bar, 2),
    '</div>',
    ...list.flatMap((t, i) => [
      `{${name} === '${id(i)}' && (`,
      '  <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6">',
      ...t.items.flatMap((x) => ind(['<div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-3">', ...ind([...(x.title.trim() && x.def !== 'block' ? [`<h3 className="font-semibold">${jsxText(x.title.trim())}</h3>`] : []), ...renderItem(e, x, width)], 2), '</div>'], 4)),
      '  </div>',
      ')}',
    ]),
  ];
};
