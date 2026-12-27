/** 출력 전 입력 검사 */
import { type ApiInput, isFileType } from '@/entities/api';

export function validateApi(input: ApiInput): string[] {
  const errors: string[] = [];
  if (!input.url.trim()) errors.push('API 주소를 입력하세요.');
  if (!input.fnName.trim()) errors.push('함수명을 입력하세요. (URL 입력 후 자동 제안 버튼 사용 가능)');
  const names = input.params.map((p) => p.name.trim()).filter(Boolean);
  const dup = names.filter((n, i) => names.indexOf(n) !== i);
  if (dup.length) errors.push(`파라미터 이름이 중복됩니다: ${[...new Set(dup)].join(', ')}`);
  const files = input.params.filter((p) => p.name.trim() && isFileType(p.type));
  const misplaced = files.filter((p) => p.in !== 'body' || input.method === 'GET').map((p) => p.name.trim());
  if (misplaced.length) errors.push(`파일(File)은 body 위치에만 넣을 수 있습니다: ${misplaced.join(', ')} — POST · PUT · PATCH 의 body 로 바꾸세요.`);
  else if (files.length && input.purpose === 'query') errors.push('파일을 보내는 API 는 변경(useMutation)이어야 합니다 — 용도를 변경으로 바꾸세요.');
  return errors;
}
