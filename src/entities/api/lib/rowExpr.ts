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
