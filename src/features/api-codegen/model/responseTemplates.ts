/**
 * ⑥ 응답 "예시 모양 넣기" 의 기본 틀 — Swagger 문서에 응답 정의가 없거나 Swagger 없이 넣을 때.
 * 필드는 자리 표시(id · name)라 실제 응답 필드로 고쳐 쓴다. 래퍼 틀은 래퍼 해제 키(data)도 함께 넣는다.
 */
const item = { id: 1, name: '이름' };

export const RESPONSE_TEMPLATES: { id: string; label: string; desc: string; example: unknown; unwrapKey?: string }[] = [
  { id: 'object', label: '{ … } 단건 객체', desc: '상세 조회 — 객체 하나 (필드는 실제 응답에 맞게 고치기)', example: item },
  { id: 'list', label: '[{ … }] 목록 배열', desc: '목록 조회 — 같은 모양 객체의 배열', example: [item] },
  { id: 'page', label: '{ items, totalCount } 페이지', desc: '페이지 조회 — 목록 + 전체 개수', example: { items: [item], totalCount: 1 } },
  { id: 'wrap', label: '{ code, message, data } 공통 래퍼', desc: '모든 응답을 감싸는 서버 — 래퍼 해제 키 data 도 함께 넣음', example: { code: 0, message: 'OK', data: item }, unwrapKey: 'data' },
];
