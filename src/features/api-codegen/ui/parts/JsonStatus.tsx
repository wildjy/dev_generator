import { infer, parseExample, schemaShape, type SchemaSource } from '@/entities/api';
import { describeShape } from '../../lib/preview';

export function JsonStatus({ text, emptyHint }: { text: string; emptyHint: string }) {
  if (!text.trim()) return <span className="text-2xs text-gray-400">{emptyHint}</span>;
  const r = parseExample(text);
  if (!r.ok) return <span className="text-2xs text-[#c2410c]">JSON 이 아닙니다 → 텍스트 응답으로 처리 ({r.error})</span>;
  return <span className="text-2xs text-[#138a52]">✔ JSON 정상 · {describeShape(infer(r.value))}</span>;
}

/** Swagger 에서 가져온 구조를 쓰는 중인지 */
export function SchemaStatus({ src, text }: { src?: SchemaSource; text: string }) {
  if (!src) return null;
  return schemaShape(src, text) ? (
    <span className="text-2xs text-[#6b3fc4]">◆ Swagger 스키마로 타입 생성 (nullable · 선택 필드 · enum · 설명 반영)</span>
  ) : (
    <span className="text-2xs text-[#8a5a00]">예시를 고쳐서 Swagger 스키마 대신 이 예시로 타입을 추론합니다. 되돌리려면 Swagger 연결에서 다시 쌓으세요.</span>
  );
}
