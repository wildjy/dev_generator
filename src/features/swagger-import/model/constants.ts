/** 변환 규칙 상수 */

/** 스키마를 따라 내려가는 최대 깊이 (순환 참조 · 너무 깊은 구조 방지) */
export const MAX_DEPTH = 14;

/** 함수명으로 쓸 수 없는 JS 예약어 */
export const JS_RESERVED = new Set(
  'break case catch class const continue debugger default delete do else enum export extends false finally for function if import in instanceof new null return super switch this throw true try typeof var void while with yield let static implements interface package private protected public await'.split(' '),
);
