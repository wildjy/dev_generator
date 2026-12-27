/**
 * 값 구조(Shape) — 예시 JSON 추론 · Swagger 스키마 변환 · 타입 출력이 함께 쓰는 모델.
 * enum · name · desc 는 Swagger 스키마에서 만들 때만 채워진다 (예시값 추론에는 없음)
 */
export type PrimT = 'string' | 'number' | 'boolean';

/**
 * 값 제약 — Swagger 스키마의 검증 키워드 (상태 · 폼 단계의 검증 규칙이 쓴다, 타입 출력에는 쓰지 않는다)
 * min · max = minimum · maximum (exclusive 면 exclusiveMin · exclusiveMax), integer = type integer
 */
export interface ValueRules {
  min?: number;
  max?: number;
  exclusiveMin?: boolean;
  exclusiveMax?: boolean;
  integer?: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  /** email · date · date-time · uri · uuid … */
  format?: string;
  minItems?: number;
  maxItems?: number;
  /** 파일 — 받을 형식 (<input accept> 와 같은 표기: .png,.jpg · image/*) */
  accept?: string;
  /** 파일 — 한 개의 최대 크기 (MB) */
  maxMb?: number;
}

export type Shape =
  | { kind: 'prim'; t: PrimT; example?: unknown; enum?: (string | number | boolean)[]; rules?: ValueRules }
  | { kind: 'null' }
  | { kind: 'unknown' }
  | { kind: 'array'; item: Shape; rules?: ValueRules }
  /** 키가 정해지지 않은 객체 — 값 모양만 같다 (Swagger additionalProperties: { 스키마 } → Record<string, T>) */
  | { kind: 'record'; value: Shape }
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
