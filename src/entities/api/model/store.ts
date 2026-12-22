/**
 * "API 연동" 작업 공간 저장소 읽기 · 쓰기 (공통) — 쌓인 API · 현재 입력 · 프로젝트 설정.
 * API 테스트 · Swagger 연결 · 상태 · 폼 · 미리 보기가 같은 키를 읽고 쓰므로, 기본값 합치기 규칙을 여기 하나로 둔다
 * (저장된 값에 없는 필드는 기본값으로 채움 — 예전 버전에서 저장한 값도 그대로 쓸 수 있게).
 * "API 연동" 화면 자체는 생성기 작업 공간(pages/generator)이 같은 키를 쓴다.
 */
import { STORAGE_KEY } from '@/shared/config/storage';
import { loadRaw, save } from '@/shared/lib/io';
import { loadStructure } from '@/shared/lib/project';
import { apiItemKey } from '../lib/item';
import { fixPurpose } from '../lib/purpose';
import { defaultApiInput, defaultApiSettings } from './defaults';
import type { ApiInput, ApiSettings } from './types';

const KEY = STORAGE_KEY.apiQuery;

/** 쌓인 API 목록 (api-query:stack) */
export const loadApiStack = (): ApiInput[] => loadRaw<Partial<ApiInput>[]>(KEY.stack, []).map((a) => fixPurpose({ ...defaultApiInput(), ...a }));
export const saveApiStack = (list: ApiInput[]) => save(KEY.stack, list);

/** "API 연동" 의 현재 입력 (api-query:input) — 쌓인 API 가 없을 때 쓴다 */
export const loadApiInput = (): ApiInput => fixPurpose({ ...defaultApiInput(), ...loadRaw<Partial<ApiInput>>(KEY.input, {}) });
export const saveApiInput = (input: ApiInput) => save(KEY.input, input);

/** 프로젝트 설정 (api-query:settings) — 폴더 구조는 프레임 공통 값(project:structure)으로 채운다 */
export const loadApiSettings = (): ApiSettings => ({ ...defaultApiSettings(), ...loadRaw<Partial<ApiSettings>>(KEY.settings, {}), structure: loadStructure() });
export const saveApiSettings = (settings: ApiSettings) => save(KEY.settings, settings);
/** 설정 일부만 바꿔 저장 — 저장된 나머지 값은 그대로. 바뀐 설정 전체를 돌려준다 */
export const patchApiSettings = (patch: Partial<ApiSettings>): ApiSettings => {
  const next = { ...loadApiSettings(), ...patch };
  saveApiSettings(next);
  return next;
};

/** API 테스트에서 "저장" 한 요청 값 (tester:values) — 이 API(apiItemKey)의 입력칸 이름 → 글자. 없으면 빈 객체 */
export const loadSavedTestValues = (input: ApiInput): Record<string, string> => loadRaw<Record<string, Record<string, string>>>(STORAGE_KEY.tester.values, {})[apiItemKey(input)] ?? {};
