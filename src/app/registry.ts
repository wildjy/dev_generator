import { apiQueryGenerator } from '@/features/api-codegen';
import { componentGenerator } from '@/features/component-codegen';
import { stateFormGenerator } from '@/features/form-codegen';
import { mockGenerator } from '@/features/mock-codegen';
import { moduleGenerator } from '@/features/module-codegen';
import { pageGenerator } from '@/features/page-codegen';
import { ComponentPreview, FormPreview, generateModuleSite, ModulePreview, PagePreview, withScreenFiles } from '@/widgets/screen-preview';
import { findSwaggerApi } from '@/widgets/swagger-api-picker';
import type { AnyGenerator } from '@/shared/lib/generator';
import { ApiFormWithSwagger } from './ApiFormWithSwagger';

/**
 * 생성기 등록소.
 * 새 생성기를 만들면 src/features/<이름>/index.ts 에서 Generator 를 export 하고 여기에 추가한다.
 */
export const GENERATORS: AnyGenerator[] = [
  // API 연동 입력 폼에 Swagger API 드롭다운(위젯)을 끼운다 — feature 끼리는 서로 import 할 수 없어 app 에서 조립
  // 함께 쌓을 API "불러오기" — 마지막으로 연결한 Swagger 문서에서 먼저, 없으면 예시에서
  {
    ...apiQueryGenerator,
    Form: ApiFormWithSwagger,
    findItem: (name, stack) => {
      const sw = findSwaggerApi(name);
      return sw ? { input: sw, from: 'Swagger 문서' } : (apiQueryGenerator.findItem?.(name, stack) ?? null);
    },
  },
  // 상태 · 폼에 미리 보기(위젯 — API 테스트 실행기 · 1단계 생성기를 함께 씀)를 끼운다
  { ...stateFormGenerator, Preview: FormPreview },
  // UI 컴포넌트 (3단계) — 같은 미리 보기 위젯 (입력 · 검색 화면은 2단계 코드를 함께 만들어 그림)
  { ...componentGenerator, Preview: ComponentPreview },
  // 페이지 조립 (4단계) — 1 · 2 · 3단계 코드를 함께 만들어 주소를 오가며 본다. 3단계 화면 코드도 함께 출력
  { ...pageGenerator, generate: withScreenFiles(pageGenerator.generate), Preview: PagePreview },
  // 목 데이터 · 테스트 (5단계) — 1단계 요청 함수 · 훅을 서버 없이 시험하는 코드
  mockGenerator,
  // 모듈 조립 — 공통 틀 + 페이지 여러 개. 미리 보기는 iframe (너비별 반응형 · 스크롤)
  { ...moduleGenerator, generate: generateModuleSite, Preview: ModulePreview },
];
