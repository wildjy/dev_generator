import type { Generator } from '@/shared/lib/generator';
import { STATE_FORM_ID } from '@/shared/config/storage';
import { StructurePickerCompact } from '@/shared/ui';
import { type FormInput, type FormSettings, defaultFormInput, defaultFormSettings } from './form';
import { generateForm } from '../lib/generate';
import { apiItemKey, refreshFormLabels, validateForm } from '@/entities/api';
import { FormInputForm } from '../ui/FormInputForm';
import { FormSettingsForm } from '../ui/FormSettingsForm';
import { FORM_LEVELS, FORM_VARIANTS } from './constants';
import { FORM_SAMPLES } from './samples';

export { STATE_FORM_ID };

export const stateFormGenerator: Generator<FormInput, FormSettings> = {
  id: STATE_FORM_ID,
  name: '상태 · 폼 — 입력 값 · 검증 · 화면 상태',
  description: '1단계 API 를 가져와 입력 폼(검증 · 제출) 또는 검색 조건 폼과 화면 상태(store)를 생성',
  defaultInput: defaultFormInput,
  fixInput: refreshFormLabels,
  defaultSettings: defaultFormSettings,
  Form: FormInputForm,
  SettingsForm: FormSettingsForm,
  levels: FORM_LEVELS,
  // 폴더 구조는 프레임 공통 값(project) — 1단계와 같은 구조로 파일 경로 · import 를 정한다
  generate: (input, settings, level, variants, project) => generateForm(input, settings, level, variants, project?.structure),
  validate: validateForm,
  apiKeyOf: (input) => (input.api ? apiItemKey(input.api) : null),
  samples: FORM_SAMPLES,
  variants: FORM_VARIANTS,
  FilesAside: StructurePickerCompact,
  emptyGuide: [
    '1단계 "API 연동" 에서 API 를 출력해 쌓습니다 (또는 위 "예시" 를 불러옵니다).',
    '① 에서 그 API 를 골라 "가져오기" — 입력칸 · 규칙 · 선택지가 채워집니다.',
    '③ 에서 라벨 · 입력칸 종류 · 필수 · 규칙을 다듬고 "출력".',
    '레벨 · 폼 방식(useState / react-hook-form + zod) · 화면 상태 탭으로 결과를 고릅니다.',
  ],
};
