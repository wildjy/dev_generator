/** 연결 정보 만들기 · Swagger 문서 주소 후보 · origin */
import type { Profile } from '../model/types';

export const newProfile = (): Profile => ({ id: `s${Date.now().toString(36)}`, name: '', specUrl: '', serverUrl: '', stripPrefix: '', unwrapKey: '', loginRequest: '' });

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

export const originOf = (url: string) => {
  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
};
