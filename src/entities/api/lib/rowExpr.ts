/** 응답에서 행 · 값을 꺼내는 식 — 3단계 화면과 모듈 조립이 같이 쓴다 */
import { isIdent } from './naming';
import { prop } from './respView';
import type { FieldAccess, ScreenAnalysis } from './uiPlan';

/** 필드 이름 → 타입 자리의 글자 */
const quote = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

/** 값 식 — 비어 있을 수 있는 앞 조각 뒤에는 ?. */
export function accessExpr(base: string, acc: FieldAccess): string {
  let e = base;
  acc.path.forEach((p, i) => {
    const opt = i > 0 && acc.path[i - 1].maybe;
    e += isIdent(p.key) ? `${opt ? '?.' : '.'}${p.key}` : `${opt ? '?.' : ''}[${JSON.stringify(p.key)}]`;
  });
  return e;
}

/** 응답의 행 배열 식 — 키가 자유로운 객체(Record)는 키 · 값 쌍, 목록 필드가 선택(?)이면 없을 때 빈 배열 */
export const listRowsExpr = (a: ScreenAnalysis, data: string): string => {
  if (a.entries) return `Object.entries(${data}).map(([key, value]) => ({ key, value }))`;
  if (!a.rowsKey) return data;
  const at = prop(data, a.rowsKey);
  return a.rowsOptional ? `(${at} ?? [])` : at;
};
/** 행 하나의 타입 식 (data = 응답 타입 이름) */
export const listRowType = (a: ScreenAnalysis, data: string): string =>
  a.entries ? `{ key: string; value: ${data}[string] }` : a.rowsKey ? (a.rowsOptional ? `NonNullable<${data}[${quote(a.rowsKey)}]>[number]` : `${data}[${quote(a.rowsKey)}][number]`) : `${data}[number]`;

/** 페이지 정보 필드 식 — 묶음 객체(pagination 등) 안이면 그 안에서 */
export const pageMetaExpr = (a: ScreenAnalysis, data: string, key: string): string => {
  if (!a.metaKey) return prop(data, key);
  const box = prop(data, a.metaKey);
  const tail = prop('', key);
  return !a.metaOptional ? box + tail : tail.startsWith('.') ? `${box}?${tail}` : `${box}?.${tail}`;
};
/** 전체 개수 식 — 선택 필드면 대신 쓸 값 */
export const totalCountExpr = (a: ScreenAnalysis, data: string, fallback: string): string => {
  const v = pageMetaExpr(a, data, a.totalKey!);
  return a.totalOptional ? `(${v} ?? ${fallback})` : v;
};
/** 다음 페이지가 있는지 — 응답이 알려 주면 그대로, 아니면 받은 행이 한 페이지를 채웠는지. size = 요청에 크기가 없을 때 쓸 개수 */
function nextPageExpr(a: ScreenAnalysis, rows: string, size: number): string {
  const f = a.nextFlag;
  if (f) return f.last ? `${pageMetaExpr(a, 'data', f.key)} === false` : pageMetaExpr(a, 'data', f.key);
  const own = a.sizeParam ? 'PAGE_SIZE' : String(size);
  // 서버가 크기를 줄여 줄 수 있으므로 응답의 크기가 먼저
  if (a.respSizeKey) return `${rows}.length >= (${pageMetaExpr(a, 'data', a.respSizeKey)} || ${own})`;
  return a.sizeParam ? `${rows}.length >= PAGE_SIZE` : `${rows}.length > 0`;
}
/** 전체 페이지 수 식 — rows = 받은 행 변수, shown = 지금 페이지(1부터) 식 */
export function pageTotalExpr(a: ScreenAnalysis, o: { rows: string; shown: string; size: number; data?: string }): string {
  if (a.openEnd) return `${o.shown} + (${nextPageExpr(a, o.rows, o.size)} ? 1 : 0)`;
  if (a.totalPagesKey) return `Math.max(1, ${pageMetaExpr(a, 'data', a.totalPagesKey)}${a.totalPagesOptional ? ' ?? 1' : ''})`;
  // 응답의 크기가 비었거나 0 이면 설정한 개수로 (0 으로 나누지 않게)
  const total = totalCountExpr(a, o.data ?? 'data', '0');
  if (a.respSizeKey) return `Math.max(1, Math.ceil(${total} / (${pageMetaExpr(a, 'data', a.respSizeKey)} || ${o.size})))`;
  return `Math.max(1, Math.ceil(${total} / PAGE_SIZE))`;
}
