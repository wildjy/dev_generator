/** Swagger 연결 정보 (이 PC 브라우저 저장소에만 남는다) */
export interface Profile {
  id: string;
  name: string;
  /** 지금 고른(또는 입력 중인) Swagger 화면 주소 또는 문서(JSON) 주소 */
  specUrl: string;
  /** 이 연결에 등록한 Swagger 주소들 — 한 서버에 문서가 여러 개일 때 (2개 이상이면 드롭다운) */
  specUrls?: string[];
  /** 주소별 문서 제목 (드롭다운 표시용, 연결에 성공하면 채운다) */
  specTitles?: Record<string, string>;
  /** 실제 API 서버 origin (비우면 문서 주소의 origin) */
  serverUrl: string;
  /** apiClient prefixUrl 에 들어 있는 공통 경로 (비우면 문서의 공통 prefix) */
  stripPrefix: string;
  /** 공통 응답 래퍼 키 (예: data) */
  unwrapKey: string;
  /** 로그인 요청 (예: GET /auth/fake-login?userId=...) */
  loginRequest: string;
}
