import { apiQueryGenerator } from '@/features/api-codegen';
import { stateFormGenerator } from '@/features/form-codegen';
import { FormPreview } from '@/widgets/form-preview';
import type { AnyGenerator } from '@/shared/lib/generator';
import { ApiFormWithSwagger } from './ApiFormWithSwagger';

/**
 * 생성기 등록소.
 * 새 생성기를 만들면 src/features/<이름>/index.ts 에서 Generator 를 export 하고 여기에 추가한다.
 */
export const GENERATORS: AnyGenerator[] = [
  // API 연동 입력 폼에 Swagger API 드롭다운(위젯)을 끼운다 — feature 끼리는 서로 import 할 수 없어 app 에서 조립
  { ...apiQueryGenerator, Form: ApiFormWithSwagger },
  // 상태 · 폼에 미리 보기(위젯 — API 테스트 실행기 · 1단계 생성기를 함께 씀)를 끼운다
  { ...stateFormGenerator, Preview: FormPreview },
];
