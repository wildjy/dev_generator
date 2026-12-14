import type { ApiInput, ApiSettings } from '@/entities/api';

/** 입력 폼(ApiForm)이 생성기 작업 화면에서 받는 값 */
export interface ApiFormProps {
  value: ApiInput;
  onChange: (next: ApiInput) => void;
  settings: ApiSettings;
  /** 프로젝트 설정 바꾸기 (예: 남아 있는 prefix 비우기) */
  onSettingsChange?: (next: ApiSettings) => void;
}

/** 메서드 · 용도에 맞춘 입력 예시 (placeholder) */
export type Hint = { url: string; fn: string; desc: string; param: string; type: string; invalidate: string; body: string; response: string; note: string };
