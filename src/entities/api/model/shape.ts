/**
 * 값 구조(Shape) — 예시 JSON 추론 · Swagger 스키마 변환 · 타입 출력이 함께 쓰는 모델.
 * enum · name · desc 는 Swagger 스키마에서 만들 때만 채워진다 (예시값 추론에는 없음)
 */
export type PrimT = 'string' | 'number' | 'boolean';

export type Shape =
  | { kind: 'prim'; t: PrimT; example?: unknown; enum?: (string | number | boolean)[] }
  | { kind: 'null' }
  | { kind: 'unknown' }
  | { kind: 'array'; item: Shape }
  | { kind: 'object'; fields: Field[]; name?: string }
  | { kind: 'union'; options: Shape[] };

export interface Field {
  key: string;
  shape: Shape;
  optional: boolean;
  /** 필드 설명 (JSDoc 으로 출력) */
  desc?: string;
}

export type ObjectShape = Extract<Shape, { kind: 'object' }>;
