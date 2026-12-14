/** 출력 전 입력 검사 */
import type { ApiInput } from '@/entities/api';

export function validateApi(input: ApiInput): string[] {
  const errors: string[] = [];
  if (!input.url.trim()) errors.push('API 주소를 입력하세요.');
  if (!input.fnName.trim()) errors.push('함수명을 입력하세요. (URL 입력 후 자동 제안 버튼 사용 가능)');
  const names = input.params.map((p) => p.name.trim()).filter(Boolean);
  const dup = names.filter((n, i) => names.indexOf(n) !== i);
  if (dup.length) errors.push(`파라미터 이름이 중복됩니다: ${[...new Set(dup)].join(', ')}`);
  return errors;
}
