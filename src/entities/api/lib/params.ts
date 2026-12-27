import type { Shape } from '../model/shape';
import type { ApiInput, SchemaSource } from '../model/types';

/** 배열 타입인지 (같은 쿼리 키를 여러 번 보내는 파라미터) */
export const isArrayType = (t: string) => t.endsWith('[]');

/** 입력칸 예시가 Swagger 에서 가져온 그대로면 그 구조를 돌려준다 */
export const schemaShape = (src: SchemaSource | undefined, text: string): Shape | undefined =>
  src && src.example.trim() === text.trim() ? src.shape : undefined;

/** 파일 타입인지 (File · File[]) */
export const isFileType = (t: string) => t === 'File' || t === 'File[]';
/** 본문을 FormData(multipart/form-data)로 보내는 API 인지 — body 위치에 파일이 있으면 */
export const usesFormData = (api: Pick<ApiInput, 'method' | 'params'>) => api.method !== 'GET' && api.params.some((p) => p.in === 'body' && isFileType(p.type) && p.name.trim());

/** accept 표기를 나눈다 — .png · image/* · application/pdf */
export const acceptTokens = (accept: string | undefined) =>
  (accept ?? '')
    .split(',')
    .map((x) => x.trim().toLowerCase())
    .filter((x) => /^\.[a-z0-9]+$/.test(x) || /^[a-z]+\/([a-z0-9.+-]+|\*)$/.test(x));

/** 파일 이름 · 형식이 accept 에 맞는지 (비면 모두 받음) */
export function acceptsFile(accept: string | undefined, file: { name: string; type: string }): boolean {
  const tokens = acceptTokens(accept);
  const name = file.name.toLowerCase();
  return !tokens.length || tokens.some((t) => (t.startsWith('.') ? name.endsWith(t) : t.endsWith('/*') ? file.type.startsWith(t.slice(0, -1)) : file.type === t));
}
