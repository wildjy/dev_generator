import type { Shape } from '../model/shape';
import type { SchemaSource } from '../model/types';

/** 배열 타입인지 (같은 쿼리 키를 여러 번 보내는 파라미터) */
export const isArrayType = (t: string) => t.endsWith('[]');

/** 입력칸 예시가 Swagger 에서 가져온 그대로면 그 구조를 돌려준다 */
export const schemaShape = (src: SchemaSource | undefined, text: string): Shape | undefined =>
  src && src.example.trim() === text.trim() ? src.shape : undefined;
