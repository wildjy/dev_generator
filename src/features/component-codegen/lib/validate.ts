import { analyzeScreen, pascalCase } from '@/entities/api';
import type { ComponentInput } from '../model/types';

/** 입력 검증 — 비면 통과 */
export function validateComponent(input: ComponentInput): string[] {
  if (!input.api) return ['① 에서 1단계 API 를 가져오세요.'];
  const errs: string[] = [];
  const a = analyzeScreen(input.api);
  if (a.kind === 'none') errs.push(...a.why);
  if (!pascalCase(input.name)) errs.push('② 컴포넌트 이름을 적어 주세요 (예: ProductList).');
  if (a.kind !== 'none' && !input.columns.some((c) => c.show && a.fields.some((f) => f.key === c.key))) errs.push('③ 화면 설계표에서 보일 열을 하나 이상 켜 주세요.');
  const labels = input.columns.filter((c) => c.show).map((c) => c.label.trim() || c.key);
  const dup = labels.find((l, i) => labels.indexOf(l) !== i);
  if (dup) errs.push(`③ 라벨 "${dup}" 이 두 열에 있습니다 — 화면에서 구분되게 바꿔 주세요.`);
  return errs;
}
