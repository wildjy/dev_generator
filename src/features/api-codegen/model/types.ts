import type { ReactNode } from 'react';
import type { ApiInput, ApiSettings } from '@/entities/api';

/** 입력 폼(ApiForm)이 생성기 작업 화면에서 받는 값 */
export interface ApiFormProps {
  value: ApiInput;
  onChange: (next: ApiInput) => void;
  settings: ApiSettings;
  /** 프로젝트 설정 바꾸기 (예: 남아 있는 prefix 비우기) */
  onSettingsChange?: (next: ApiSettings) => void;
  /** ① API 주소 입력칸 위에 끼울 영역 (예: Swagger API 드롭다운 — app 계층이 위젯을 넣는다) */
  urlTop?: ReactNode;
}

/** 메서드 · 용도에 맞춘 입력 예시 (placeholder) */
export type Hint = { url: string; fn: string; desc: string; param: string; type: string; invalidate: string; body: string; response: string; note: string; /** ⑦ 요청 본문이 무엇인지 (헷갈리는 점) */ req: string; /** ⑥ 응답이 무엇인지 (헷갈리는 점) */ resp: string };
