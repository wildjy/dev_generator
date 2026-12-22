/** 값 구조(Shape) → 예시 값 — Swagger 가져오기(응답 · 본문 예시) · UI 컴포넌트 L5 경계값 점검이 같이 쓴다 */
import type { Shape } from '../model/shape';

/** 구조 → 예시 JSON 값 (목 서버 · 테스트 · 예시 칸 표시용) */
export function exampleFromShape(s: Shape, key = ''): unknown {
  switch (s.kind) {
    case 'prim':
      if (s.example !== undefined && s.example !== null && typeof s.example === s.t) return s.example;
      if (s.enum?.length) return s.enum[0];
      if (s.t === 'number') return 0;
      if (s.t === 'boolean') return true;
      return /date|At$|time/i.test(key) ? '2025-01-01T00:00:00.000Z' : key || 'string';
    case 'null':
      return null;
    case 'unknown':
      return {};
    case 'array':
      return [exampleFromShape(s.item, key)];
    case 'union': {
      const first = s.options.find((o) => o.kind !== 'null') ?? s.options[0];
      return exampleFromShape(first, key);
    }
    case 'object':
      return Object.fromEntries(s.fields.map((f) => [f.key, exampleFromShape(f.shape, f.key)]));
    case 'record':
      return { key: exampleFromShape(s.value, 'value') };
  }
}
