/** API 테스트 화면 상수 */
import type { ErrorCategory, ErrorOrigin } from '@/features/api-test';

/** 실행할 수 있는 생성 코드 레벨 — 공통(shared/lib/generator)의 것 */
export { LEVELS } from '@/shared/lib/generator';

export const CATEGORY_LABEL: Record<ErrorCategory, string> = {
  http: 'HTTP 오류',
  network: '네트워크',
  timeout: '시간 초과',
  parse: '응답 형식',
  code: '코드 오류',
  runner: '응답 없음',
  unknown: '기타',
};

/** 오류가 난 곳 — 이름 · 뱃지 색 */
export const ORIGIN_LABEL: Record<ErrorOrigin, { label: string; tone: 'blue' | 'amber' | 'red' | 'gray' }> = {
  code: { label: '코드 오류', tone: 'blue' },
  request: { label: '서버가 거절 · 보낸 값/권한', tone: 'amber' },
  server: { label: '서버 오류', tone: 'red' },
  connection: { label: '연결 문제', tone: 'gray' },
};
