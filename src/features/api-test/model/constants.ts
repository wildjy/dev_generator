import type { Scenario } from './types';

/** 테스트용 ky 시간 제한 · 실행기 전체 제한 (ms) — 목 서버 ("시간 초과" 시나리오를 빨리 보려고 짧게) */
export const KY_TIMEOUT = 3000;
export const RUNNER_TIMEOUT = 6000;
/** 실제 서버는 느린 조회 · 검색도 있으므로 길게 — 게이트 중계 제한(30초)보다 조금 짧게 해서 ky 의 TimeoutError 로 보이게 */
export const REAL_KY_TIMEOUT = 25_000;
export const REAL_RUNNER_TIMEOUT = 30_000;
/** 서버 종류별 시간 제한 */
export const timeoutsFor = (mode: 'mock' | 'real') => (mode === 'real' ? { ky: REAL_KY_TIMEOUT, runner: REAL_RUNNER_TIMEOUT } : { ky: KY_TIMEOUT, runner: RUNNER_TIMEOUT });

export const SCENARIOS: { id: Scenario; label: string; desc: string }[] = [
  { id: 'ok', label: '정상', desc: '응답 예시를 그대로 돌려줍니다 — 단, 받은 값이 API 정보(필수 · 형식 · 선택지 · 규칙)에 맞지 않으면 400, 검색 조건은 응답 예시의 같은 이름 필드로 거릅니다' },
  { id: 'slow', label: '느린 응답', desc: '1.5초 뒤 정상 응답' },
  { id: 'shape', label: '구조 다름', desc: '필드 하나를 빼고, 숫자 필드를 문자열로 바꿔 돌려줍니다' },
  { id: 'empty', label: '빈 응답', desc: '204 No Content (본문 없음)' },
  { id: 'html', label: 'HTML 응답', desc: '200 이지만 JSON 대신 HTML (로그인 페이지 · 프록시 오류 페이지 등)' },
  { id: '400', label: '400', desc: '잘못된 요청' },
  { id: '401', label: '401', desc: '인증 필요 (로그인 만료 · 토큰 없음)' },
  { id: '404', label: '404', desc: '경로 또는 데이터 없음' },
  { id: '500', label: '500', desc: '서버 내부 오류' },
  { id: 'network', label: '네트워크 오류', desc: '서버에 연결하지 못함 (서버 꺼짐 · 주소 틀림 · CORS 차단)' },
  { id: 'timeout', label: '시간 초과', desc: `응답이 오지 않음 (테스트용 ky 시간 제한 ${KY_TIMEOUT / 1000}초)` },
];

export const STATUS_TEXT: Record<number, string> = { 200: 'OK', 204: 'No Content', 400: 'Bad Request', 401: 'Unauthorized', 404: 'Not Found', 500: 'Internal Server Error' };

/** 목 서버 주소 (fetch 가로채기 대상) */
export const MOCK_ORIGIN = 'http://mock.server';
export const jsonHeaders = { 'content-type': 'application/json; charset=utf-8' };

/** 상태 코드별 흔한 원인 */
export const STATUS_CAUSE: Record<number, string> = {
  400: '보낸 값이 서버 규칙에 맞지 않습니다. 필수값 · 형식 · 범위를 확인하세요.',
  401: '로그인이 필요하거나 토큰이 만료되었습니다. Authorization 헤더를 확인하세요.',
  403: '권한이 없는 사용자입니다.',
  404: '주소(경로)가 틀렸거나 해당 데이터가 없습니다. prefix 제거 설정과 path 파라미터 값을 확인하세요.',
  409: '데이터가 이미 있거나 상태가 충돌합니다.',
  500: '서버 내부 오류입니다. 서버 로그를 확인하세요.',
};
