/** 내 정보 — 보기 ↔ 고치기 (고치기 API 가 있을 때). 고치는 폼은 보고 있던 값으로 채운다 */
import { ind, viewButton } from '@/entities/api';
import { apiOf } from '../bind';
import { formTag, renderScreen } from '../render';
import { sideForm } from '../screens';
import type { Flow } from './index';

export const profile: Flow = (e, m) => {
  const view = renderScreen(e, m);
  const form = sideForm(e.c.v, m, 'edit', apiOf(e.c.v, m));
  if (!form) return view;
  const n = e.state.filter((l) => l.startsWith('const [editing')).length;
  const name = n ? `editing${n + 1}` : 'editing';
  const set = `set${name[0].toUpperCase()}${name.slice(1)}`;
  e.u.react('useState');
  e.state.push(`const [${name}, ${set}] = useState(false);`);
  const ui = { kit: e.c.kit, used: e.u.shared };
  const right = (b: string[]) => ['<div className="flex justify-end">', ...ind(b, 2), '</div>'];
  return [
    `{${name} ? (`,
    '  <>',
    ...ind([...formTag(e, m, form, [`${set}(false)`]), ...right(viewButton(ui, '취소', { onClick: `() => ${set}(false)` }))], 4),
    '  </>',
    ') : (',
    '  <>',
    ...ind([...view, ...right(viewButton(ui, '고치기', { onClick: `() => ${set}(true)`, primary: true }))], 4),
    '  </>',
    ')}',
  ];
};
