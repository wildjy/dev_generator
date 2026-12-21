import { useMemo, useState } from 'react';
import { type ApiInput, parseUrl } from '@/entities/api';
import type { ResponseShapeOption } from '@/features/api-codegen';
import { responseSchemaSuggestions, typeNameOf } from '@/features/swagger-import';
import { STORAGE_KEY, type SwaggerSource } from '@/shared/config/storage';
import { loadRaw } from '@/shared/lib/io';
import { loadSourceDoc } from './useSwaggerSource';

/** 설명에 보일 필드 이름 (앞 4개) */
const fieldText = (fields: string[]) => (fields.length ? ` · ${fields.slice(0, 4).join(', ')}${fields.length > 4 ? ` 외 ${fields.length - 4}개` : ''}` : '');

/**
 * ⑥ 응답 "예시 모양 넣기" 에 더할 Swagger 스키마 — 마지막으로 연결한 문서의 이름 붙은 스키마.
 * 주소와 이름이 맞는 스키마(단건 · 목록)를 "추천" 으로 앞에, 나머지 객체 스키마는 이름순. 문서가 없으면 빈 목록.
 * 어떤 문서 · API 든 같은 규칙이라, 응답 정의가 빠진 API(200 설명만)도 여기서 고른다.
 */
export function useResponseShapes(value: ApiInput): ResponseShapeOption[] {
  const [source] = useState(() => loadRaw<SwaggerSource | null>(STORAGE_KEY.swagger.source, null));
  const doc = useMemo(() => (source ? loadSourceDoc(source) : null), [source]);
  const path = parseUrl(value.url).path;
  /** Swagger 에서 온 API 면 그 태그 (추천 순서에 씀) */
  const tag = doc?.ops.find((o) => o.key === value.schema?.from)?.tag ?? '';
  return useMemo(() => {
    if (!doc || !path) return [];
    return responseSchemaSuggestions(doc, path, value.method, tag).map((s) => {
      const label = `${s.name}${s.list ? '[]' : ''}`;
      return {
        id: `${s.recommended ? 'rec' : 'all'}:${label}`,
        label,
        desc: `${s.recommended ? '추천 — 주소와 이름이 같은 ' : ''}Swagger 스키마 · ${s.list ? '목록(배열)' : '단건'}${fieldText(s.fields)}`,
        source: { example: s.example, shape: s.shape },
        typeName: typeNameOf(s.name),
      };
    });
  }, [doc, path, value.method, tag]);
}
