/** 미리 보기 — 화면 하나의 입력칸을 API 테스트 저장값으로 (UI 컴포넌트 · 페이지 조립이 같이 쓴다) */
import { analyzeScreen, type ComponentInput, screenOwned } from '@/entities/api';
import { type AppliedValue, withTestValues } from '@/features/form-codegen';

/** 화면에 없는 칸은 채우지 않는다 — 목록이 정하는 페이지 · 정렬 · 탭, 그리고 skip 으로 뺀 것 */
export function fillScreen(v: ComponentInput, saved: Record<string, string>, skip: (name: string) => boolean = () => false): { input: ComponentInput; applied: AppliedValue[] } {
  if (!v.api || !v.form) return { input: v, applied: [] };
  const list = analyzeScreen(v.api).kind === 'list';
  if (list && !v.withSearch) return { input: v, applied: [] };
  const own = list ? screenOwned(v.api, [v.tabs?.param, v.sort?.param]) : () => false;
  const shown = v.form.fields.filter((f) => !own(f.name.trim()) && !skip(f.name.trim()));
  const r = withTestValues({ ...v.form, fields: shown }, saved);
  if (!r.applied.length) return { input: v, applied: [] };
  const next = new Map(shown.map((f, i) => [f, r.input.fields[i]]));
  return { input: { ...v, form: { ...v.form, fields: v.form.fields.map((f) => next.get(f) ?? f) } }, applied: r.applied };
}
