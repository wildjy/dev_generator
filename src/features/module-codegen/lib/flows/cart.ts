/** 장바구니 — 고르기 · 수량 · 지우기 · 합계. 수량과 목록은 서버의 것이 기준이고, 고른 것만 화면이 들고 있는다 */
import { accessExpr, analyzeScreen, type ApiInput, confirmPopup, type FieldAccess, ind, kitOf, listRowsExpr, listRowType, viewButton } from '@/entities/api';
import type { ModuleItem } from '../../model/types';
import { needsOf } from '../account';
import { fieldFor, mustText, mutation, queryLine, responseType } from '../api';
import { apiOf, itemKeys } from '../bind';
import { type Ctx, hrefOf, pageById, Uses } from '../ctx';
import { useRouter } from '../env';
import { addPart, IMPORTS, usePart, withImports } from '../parts';
import { baseName, stateLines } from './common';
import type { Flow } from './index';

const QTY = /quantity|qty|count|amount/i;
const isNum = (f: FieldAccess) => f.path.length === 1 && f.shape.kind === 'prim' && f.shape.t === 'number';

export function cartFields(api: ApiInput, m: ModuleItem) {
  const a = analyzeScreen(api);
  const own = (k: string) => a.fields.find((f) => f.key === m.options[`f_${k}`] && isNum(f));
  const nums = a.fields.filter((f) => isNum(f) && f.key !== a.idKey);
  const qty = own('qty') ?? nums.find((f) => /quantity|qty/i.test(f.key)) ?? nums.find((f) => /count/i.test(f.key));
  // 한 개 값 — 줄의 합계(totalPrice)를 고르면 수량이 두 번 곱해진다
  const prices = nums.filter((f) => f !== qty && /price|amount|cost/i.test(f.key));
  const price = own('price') ?? prices.find((f) => /sale|discounted|unit/i.test(f.key)) ?? prices.find((f) => !/total|sum|origin|list/i.test(f.key));
  const image = fieldFor(a, m, 'image');
  return { a, qty, price, image, title: fieldFor(a, m, 'title', [image]), id: a.fields.find((f) => f.key === a.idKey) };
}
/** 수량을 바꾸는 요청에서 수량을 넣을 값 */
export const qtyNeed = (api: ApiInput) => needsOf(api).find((x) => x.type === 'number' && QTY.test(x.name) && !itemKeys(api).some((k) => k.key === x.name));

function code(c: Ctx, m: ModuleItem, api: ApiInput, name: string, path: string): string[] {
  const u = new Uses();
  const k = kitOf(c.kit);
  const ui = { kit: c.kit, used: u.shared };
  const { a, qty, price, image, title, id } = cartFields(api, m);
  const update = apiOf(c.v, m, 'update');
  const remove = apiOf(c.v, m, 'remove');
  const line = queryLine(c, u, path, api);
  const T = responseType(c, u, path, api);
  const state = stateLines(k);
  const refresh = c.level === 1 ? ['refetch();'] : [];
  const up = update && mutation(c, u, path, update, 'update');
  const del = remove && mutation(c, u, path, remove, 'remove');
  const idNum = id!.shape.kind === 'prim' && id!.shape.t === 'number';
  const idType = idNum ? 'number' : 'string';
  const conv = (target: ApiInput, e: string) => (itemKeys(target)[0].num === idNum ? e : `${idNum ? 'String' : 'Number'}(${e})`);
  const idOf = `${accessExpr('row', id!)}${id!.nullable ? (idNum ? ' ?? 0' : " ?? ''") : ''}`;
  const num = (f: FieldAccess) => (f.nullable ? `(${accessExpr('row', f)} ?? 0)` : accessExpr('row', f));
  u.react('useState');
  const min = 1;
  const popup = del ? confirmPopup(ui, { title: '상품 빼기', text: '{asking.length}개를 장바구니에서 뺄까요?', error: '{failed && <p role="alert" className="mt-2 text-sm text-red-600">{failed}</p>}', label: '빼기', run: 'erase' }) : [];
  const empty = k.message('장바구니가 비어 있습니다.');
  k.used.forEach((x) => u.shared.add(x));
  const box = 'h-5 w-5 shrink-0';
  const step = (label: string, next: string, off: string) => [`<button type="button" aria-label={\`\${name} 수량 ${label}\`} disabled={${off} || update.isPending} onClick={() => setQuantity(id, ${next})} className="h-11 w-11 disabled:opacity-40 md:h-9 md:w-9">`, `  ${label === '하나 빼기' ? '−' : '+'}`, '</button>'];
  return withImports(u, c, [
    `'use client';`,
    '',
    IMPORTS,
    '',
    `type Row = ${listRowType(a, T)};`,
    `const idOf = (row: Row): ${idType} => ${idOf};`,
    "const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;",
    '',
    `export interface ${name}Props {`,
    '  /** 주문하기 — 고른 줄의 ID. 비면 버튼을 그리지 않는다 */',
    `  onOrder?: (ids: ${idType}[]) => void;`,
    '  /** 비었을 때 상품을 보러 갈 곳. 비면 버튼을 그리지 않는다 */',
    '  onShop?: () => void;',
    '}',
    '',
    `/** ${(api.description.trim() || '장바구니').replace(/\*\//g, '')} — 처음에는 모두 고른 상태. 모바일에서는 합계가 아래에 붙는다 */`,
    `export function ${name}({ onOrder, onShop }: ${name}Props) {`,
    `  ${line}`,
    '  /** 고르지 않은 줄 — 새로 담긴 줄은 고른 채로 보인다 */',
    `  const [off, setOff] = useState<${idType}[]>([]);`,
    ...(up ? [`  ${up.line}`] : []),
    ...(del ? ['  /** 뺄지 묻고 있는 줄 */', `  const [asking, setAsking] = useState<${idType}[]>([]);`, "  const [failed, setFailed] = useState('');", '  const [isPending, setPending] = useState(false);', `  ${del.line}`] : []),
    ...ind(state.map((l) => (l === 'if (isError)' ? 'if (isError && !data)' : l)), 2),
    '  if (!data) return null;',
    `  const rows = ${listRowsExpr(a, 'data')};`,
    '  if (!rows.length)',
    '    return (',
    '      <div className="flex flex-col items-center gap-2">',
    `        ${empty}`,
    '        {onShop && (',
    ...ind(viewButton(ui, '상품 보러 가기', { onClick: 'onShop', wide: true }), 10),
    '        )}',
    '      </div>',
    '    );',
    '',
    '  const picked = rows.filter((row) => !off.includes(idOf(row)));',
    `  const total = picked.reduce((sum, row) => sum + ${num(price!)} * ${num(qty!)}, 0);`,
    '  const toggle = (ids: ' + idType + '[], on: boolean) => setOff((prev) => [...prev.filter((x) => !ids.includes(x)), ...(on ? [] : ids)]);',
    ...(up
      ? [
          `  const setQuantity = (id: ${idType}, quantity: number) => {`,
          `    if (quantity < ${min} || update.isPending) return;`,
          `    update.mutate(${up.args({ [itemKeys(update!)[0].key]: conv(update!, 'id'), [qtyNeed(update!)!.name]: 'quantity' })}${refresh.length ? ', { onSuccess: () => refetch() }' : ''});`,
          '  };',
        ]
      : []),
    ...(del
      ? [
          '  const close = () => {',
          '    if (!isPending) setAsking([]);',
          '  };',
          `  const ask = (ids: ${idType}[]) => {`,
          "    setFailed('');",
          '    setAsking(ids);',
          '  };',
          '  /** 하나씩 지운다 — 중간에 실패하면 남은 것만 다시 물어본다 */',
          '  const erase = async () => {',
          '    if (isPending) return;',
          '    setPending(true);',
          "    setFailed('');",
          '    let left = asking;',
          '    try {',
          '      for (const id of asking) {',
          `        await remove.mutateAsync(${del.args({ [itemKeys(remove!)[0].key]: conv(remove!, 'id') })});`,
          '        left = left.filter((x) => x !== id);',
          '      }',
          '    } catch (e) {',
          "      setFailed(e instanceof Error ? e.message : '빼지 못했습니다.');",
          '    } finally {',
          '      setAsking(left);',
          '      setPending(false);',
          ...refresh.map((l) => `      ${l}`),
          '    }',
          '  };',
        ]
      : []),
    '',
    '  return (',
    '    <div className="flex min-w-0 flex-col gap-3">',
    '      <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-2 text-sm">',
    '        <label className="flex min-h-11 items-center gap-2 md:min-h-0">',
    `          <input type="checkbox" className="${box}" checked={picked.length === rows.length} onChange={(e) => toggle(rows.map(idOf), e.target.checked)} />`,
    '          <span>전체 고르기 ({picked.length} / {rows.length})</span>',
    '        </label>',
    ...(del ? ind(viewButton(ui, '고른 것 빼기', { onClick: '() => ask(picked.map(idOf))', wide: true, disabled: '!picked.length' }), 8) : []),
    '      </div>',
    ...(up ? ['      {update.error && <p role="alert" className="text-sm text-red-600">{update.error.message}</p>}'] : []),
    '      <ul className="flex flex-col gap-3 md:gap-0 md:divide-y md:divide-gray-200">',
    '        {rows.map((row) => {',
    '          const id = idOf(row);',
    `          const name = ${mustText(title!)};`,
    '          return (',
    '            <li key={id} className="flex min-w-0 gap-3 rounded-lg border border-gray-200 p-3 md:items-center md:rounded-none md:border-0 md:px-0">',
    `              <input type="checkbox" aria-label={\`\${name} 고르기\`} className="${box}" checked={!off.includes(id)} onChange={(e) => toggle([id], e.target.checked)} />`,
    ...(image
      ? [
          `              {${accessExpr('row', image)} ? (`,
          `                <img src={${accessExpr('row', image)}} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded object-cover" />`,
          '              ) : (',
          '                <span aria-hidden className="h-16 w-16 shrink-0 rounded bg-gray-100" />',
          '              )}',
        ]
      : []),
    '              <div className="flex min-w-0 flex-1 flex-col gap-2 md:flex-row md:items-center">',
    '                <div className="min-w-0 flex-1">',
    '                  <p className="break-words text-sm font-semibold text-gray-900">{name}</p>',
    `                  <p className="text-sm text-gray-500">{won(${num(price!)})}</p>`,
    '                </div>',
    '                <div className="flex items-center justify-between gap-3">',
    ...(up
      ? [
          '                  <div className="flex items-center rounded border border-gray-300">',
          ...ind(step('하나 빼기', `${num(qty!)} - 1`, `${num(qty!)} <= ${min}`), 20),
          `                    <span className="min-w-8 text-center text-sm tabular-nums">{${num(qty!)}}</span>`,
          ...ind(step('하나 더하기', `${num(qty!)} + 1`, 'false').map((l) => l.replace('disabled={false || update.isPending}', 'disabled={update.isPending}')), 20),
          '                  </div>',
        ]
      : [`                  <span className="text-sm text-gray-500">{${num(qty!)}}개</span>`]),
    `                  <b className="w-24 text-right text-sm tabular-nums text-gray-900">{won(${num(price!)} * ${num(qty!)})}</b>`,
    ...(del ? ['                  <button type="button" aria-label={`${name} 빼기`} onClick={() => ask([id])} className="h-11 w-11 text-gray-500 md:h-9 md:w-9">', '                    ✕', '                  </button>'] : []),
    '                </div>',
    '              </div>',
    '            </li>',
    '          );',
    '        })}',
    '      </ul>',
    '      <div className="sticky bottom-0 z-10 flex items-center justify-between gap-3 border-t border-gray-200 bg-white py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:static md:justify-end">',
    '        <p className="text-sm text-gray-700">',
    '          {picked.length}개 합계 <b className="text-lg text-gray-900">{won(total)}</b>',
    '        </p>',
    '        {onOrder && (',
    ...ind(viewButton(ui, '주문하기', { onClick: '() => onOrder(picked.map(idOf))', primary: true, wide: true, disabled: '!picked.length' }), 10),
    '        )}',
    '      </div>',
    ...(del ? ['      {asking.length > 0 && (', ...ind(popup, 8), '      )}'] : []),
    '    </div>',
    '  );',
    '}',
  ]);
}

export const cart: Flow = (e, m) => {
  const { c } = e;
  const api = apiOf(c.v, m);
  if (!api) return [];
  const need = cartFields(api, m);
  if (!need.id || !need.qty || !need.price || !need.title) return [];
  const base = baseName(api);
  const part = addPart(c, { base: /cart|basket/i.test(base) ? `${base}View` : `${base}Cart`, domain: api.domain.trim() || 'site', types: ['{N}Props'] }, (name, path) => code(c, m, api, name, path));
  const attrs: string[] = [];
  const order = String(m.options.orderPage ?? '');
  const shop = String(m.options.shopPage ?? '');
  if (pageById(c, order)) {
    useRouter(e);
    attrs.push('onOrder={() => {', '  // TODO: 고른 상품(인자로 받는 ID)을 주문서에 넘기세요 — 주소 값 · 전역 상태 · 주문 준비 API 중 프로젝트 방식으로', `  router.push(${hrefOf(c, order, e.path, e.u)});`, '}}');
  }
  if (pageById(c, shop)) {
    useRouter(e);
    attrs.push(`onShop={() => router.push(${hrefOf(c, shop, e.path, e.u)})}`);
  }
  const name = usePart(e, part);
  return attrs.length ? [`<${name}`, ...ind(attrs, 2), '/>'] : [`<${name} />`];
};
