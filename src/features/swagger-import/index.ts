/**
 * OpenAPI(Swagger) 문서 → API 연동 입력값(ApiInput) 변환.
 * - OpenAPI 3.x 와 Swagger 2.0 을 지원한다 ($ref, allOf, oneOf/anyOf, nullable, enum, 배열)
 * - 응답 · 요청 본문은 스키마 그대로의 구조(Shape)를 함께 넘겨 nullable · optional · enum · 설명이 타입에 반영되게 한다
 */
export type { ConvertOptions, ConvertResult, Json, OpenApiDoc, Operation } from './model/types';
export { commonPrefix, readOpenApi } from './lib/readDoc';
export { exampleFromShape, schemaToShape, typeNameOf } from './lib/schema';
export { namedSchemas, responseSchemaSuggestions, type SchemaSuggestion } from './lib/catalog';
export { detectWrapper, type DocWrapper, isInputOf, resolveUnwrapKey, toApiInput } from './lib/convert';
export { uniqueFnNames } from './lib/uniqueNames';
