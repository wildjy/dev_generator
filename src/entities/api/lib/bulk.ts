/**
 * 목록에서 고른 행의 일괄 처리 — 함께 쌓인 변경 API 중 행 ID 만으로(+ 고를 값 하나) 보낼 수 있는 것을 찾고, 요청 인자를 만든다.
 *   many = ID 여러 개를 한 번에 (PATCH /orders/status { orderIds, status }), 아니면 행마다 한 번씩 (DELETE /products/{productId})
 */
import { defaultFormInput } from '../model/form.defaults';
import type { FormField } from '../model/form.types';
import type { ApiInput } from '../model/types';
import { argShape, type Ctx } from './form/ctx';
import { propKey } from './form/fields';
import { formFromApi } from './form/fromApi';
import { camelCase, singular } from './naming';
import { analyzeScreen, type ScreenAnalysis } from './uiPlan';
import { buildSpec } from '../model/spec';
import { defaultApiSettings } from '../model/defaults';

export interface BulkAction {
  api: ApiInput;
  many: boolean;
  /** 행 ID 를 받는 요청 값 */
  id: FormField;
  /** 화면에서 고르는 값 (바꿀 상태 등) — 없으면 null */
  pick: FormField | null;
  /** 행 ID 와 요청 값의 타입이 다를 때 바꾸는 함수 */
  conv: 'String' | 'Number' | null;
}

const pathOf = (url: string) => url.trim().replace(/^[A-Z]+\s+/, '').replace(/^https?:\/\/[^/]+/, '').split('?')[0].replace(/\/+$/, '');
/** ids · productIds · orderIdList · selectedIds → id · productId · orderId · id */
const oneName = (name: string) => singular(name.replace(/^(selected|target|checked)(?=[A-Z])/, '').replace(/List$/, '').replace(/ids$/i, (x) => x.slice(0, -1))).replace(/^[A-Z]/, (x) => x.toLowerCase());

/** 요청 값 이름이 이 목록의 행 ID 를 가리키는지 — 같은 이름, 또는 id ↔ {도메인}Id. 흔한 이름 id 는 주소도 같은 자원이어야 한다 */
function isRowId(name: string, list: ApiInput, api: ApiInput, idKey: string): boolean {
  if (name === idKey && name !== 'id') return true;
  if (name !== 'id' && !(idKey === 'id' && name === `${camelCase(singular(list.domain))}Id`)) return false;
  if (list.domain !== api.domain) return false;
  const base = pathOf(list.url);
  const target = pathOf(api.url);
  const parent = target.replace(/\/\{[^}]+\}.*$/, '');
  return target === base || target.startsWith(`${base}/`) || (!base.includes('{') && base.startsWith(`${parent}/`));
}

function bulkOf(list: ApiInput, a: ScreenAnalysis, api: ApiInput): BulkAction | null {
  const row = a.fields.find((f) => f.key === a.idKey && f.path.length === 1)?.shape;
  if (api.purpose !== 'mutation' || !a.idKey || a.entries || row?.kind !== 'prim' || row.t === 'boolean') return null;
  const spec = buildSpec(api, defaultApiSettings(), 4);
  if (spec.bodyMode === 'exampleWhole' || spec.bodyClash) return null;
  const { fields, fixed } = formFromApi(api);
  const ids = fields.filter((f) => !f.name.includes('.') && !f.options.trim() && (f.in === 'path' ? !f.type.endsWith('[]') : f.type.endsWith('[]')) && isRowId(f.in === 'path' ? f.name : oneName(f.name), list, api, a.idKey!));
  if (fixed.length || ids.length !== 1) return null;
  const id = ids[0];
  const rest = fields.filter((f) => f !== id);
  const enums = rest.filter((f) => f.options.trim() && !f.type.endsWith('[]') && !f.name.includes('.'));
  const need = rest.filter((f) => f.required);
  // 무엇을 넣을지 화면이 모르는 필수 값이 있으면 뺀다. 필수가 없으면 하나뿐인 선택지 값을 고르게 한다
  const pick = need[0] ?? (api.method !== 'DELETE' && enums.length === 1 ? enums[0] : null);
  if (need.length > 1 || (pick && !enums.includes(pick)) || (!pick && rest.length && api.method !== 'DELETE')) return null;
  const type = id.type.startsWith('number') ? 'number' : 'string';
  return { api, many: id.in !== 'path', id, pick, conv: row.t === type ? null : type === 'number' ? 'Number' : 'String' };
}

/** 이 목록에서 쓸 수 있는 일괄 처리 — 한 번에 보내는 API 먼저 */
export function bulkActions(list: ApiInput, stack: ApiInput[]): BulkAction[] {
  const a = analyzeScreen(list);
  if (a.kind !== 'list') return [];
  return stack.flatMap((x) => bulkOf(list, a, x) ?? []).sort((x, y) => Number(y.many) - Number(x.many));
}

/** 2단계 문맥(makeFormCtx)에 넣을 입력 — 1단계 훅 이름 · 경로 · 인자 모양을 같은 규칙으로 얻는다 */
export const bulkForm = (b: BulkAction) => ({ ...defaultFormInput(), ...formFromApi(b.api) });

/** 1단계 함수(L1) · 변경 훅에 넘길 인자 식 — id · pick 은 값 식. 안 보내는 선택 값은 뺀다 */
export function bulkArgs(c: Ctx, b: BulkAction, id: string, pick: string): string {
  const sh = argShape(c);
  const value = new Map([[b.id.name.trim(), id], ...(b.pick ? [[b.pick.name.trim(), pick] as [string, string]] : [])]);
  const obj = (names: string[]) => `{ ${names.filter((n) => value.has(n)).map((n) => (value.get(n) === n ? n : `${propKey(n)}: ${value.get(n)}`)).join(', ')} }`;
  const body = [b.id, b.pick].flatMap((f) => (f?.in === 'body' ? [f.name.trim()] : []));
  const at = (it: (typeof sh.items)[number]) => (it.from === 'body' ? obj(body) : value.get(it.name));
  if (sh.mode === 'single') return at(sh.items[0]) ?? 'undefined';
  if (sh.mode === 'tuple') {
    const out = sh.items.map((it) => at(it) ?? 'undefined');
    while (out[out.length - 1] === 'undefined') out.pop();
    return out.join(', ');
  }
  if (sh.flatBody) return obj([...new Set([...sh.items.map((it) => it.name), ...body])]);
  return `{ ${sh.items.flatMap((it) => (at(it) ? [`${propKey(it.name)}: ${at(it)}`] : [])).join(', ')} }`;
}
