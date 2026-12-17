/**
 * 주소(URL) 다루기 공통 — 잘못된 주소(입력 중인 값 등)에도 오류를 던지지 않고 빈 값을 돌려준다.
 * 여러 화면(Swagger 연결 · API 테스트 · 상태 · 폼)이 같이 쓴다.
 */

/** "https://api.example.com/a/b" → "https://api.example.com" (잘못된 주소면 '') */
export const originOf = (url: string) => {
  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
};

/** "https://api.example.com:8080/a" → "api.example.com:8080" (잘못된 주소면 '') */
export const hostOf = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return '';
  }
};

/** 앞의 "http(s)://호스트" 를 떼고 경로만 — "https://api.example.com/a?x=1" → "/a?x=1" (호스트가 없으면 그대로) */
export const stripOrigin = (url: string) => url.replace(/^https?:\/\/[^/]+/, '');
