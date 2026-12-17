/** 연결 정보 만들기 · Swagger 문서 주소 후보 · origin */
import { originOf } from '@/shared/lib/url';
import type { Profile } from '../model/types';

export const newProfile = (): Profile => ({ id: `s${Date.now().toString(36)}`, name: '', specUrl: '', specUrls: [], serverUrl: '', stripPrefix: '', unwrapKey: '', loginRequest: '' });

/** 예전 저장값(주소 하나)도 목록 형태로 맞춘다 */
export const normalizeProfile = (p: Profile): Profile => (p.specUrls ? p : { ...p, specUrls: p.specUrl.trim() ? [p.specUrl.trim()] : [] });

/** 주소를 목록에 추가 (이미 있으면 그대로) */
export function withSpecUrl(p: Profile, url: string): Profile {
  const u = url.trim();
  const list = p.specUrls ?? [];
  return !u || list.includes(u) ? p : { ...p, specUrls: [...list, u] };
}

/** 드롭다운 표시 이름: 문서 제목 · 주소 */
export const specLabel = (p: Profile, url: string) => (p.specTitles?.[url] ? `${p.specTitles[url]} · ${url}` : url);

/** Swagger 화면 주소에서 문서(JSON) 주소 후보 */
export function specCandidates(url: string): string[] {
  const u = url.trim().replace(/#.*$/, '');
  const base = u.replace(/\/(index\.html)?$/, '').replace(/\/+$/, '');
  const origin = originOf(u);
  const list = [
    u,
    `${base}-json`, // NestJS: /swagger → /swagger-json
    `${base}/swagger-json`,
    `${base}/v3/api-docs`,
    `${base}/swagger/v1/swagger.json`,
    `${base}/openapi.json`,
    `${base}/swagger.json`,
    `${base}/api-docs`,
    `${base}/api-json`,
    `${origin}/v3/api-docs`,
    `${origin}/swagger/v1/swagger.json`,
  ];
  return [...new Set(list.filter((x) => /^https?:\/\//.test(x)))];
}

/** 공통(shared/lib/url) — 이 슬라이스의 다른 파일이 쓰던 이름 그대로 */
export { originOf };
