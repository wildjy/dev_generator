/** UI 컴포넌트(3단계) 입력 모델 — 타입 선언만 둔다 (기본값은 defaults.ts) */
import type { ApiInput, ColumnPlan, ScreenAnalysis } from '@/entities/api';

export interface ComponentInput {
  /** 가져온 API (1단계 쌓인 목록의 값을 복사 — 레벨별 훅 이름 · 인자 모양 · 응답 구조를 여기서 계산) */
  api: ApiInput | null;
  /** 컴포넌트 이름 (PascalCase) — 예: ProductList · ProductDetail */
  name: string;
  description: string;
  /** 화면 설계표 — 분석 결과에서 시작해 사용자가 고친 열 (보임 · 라벨 · 역할 · 순서 · 선택지 라벨 / 색) */
  columns: ColumnPlan[];
  /** 가져올 때 함께 쌓여 있던 상세 API — 목록 행을 누르면 그 값을 넘긴다 (onSelect) */
  detail: ScreenAnalysis['detail'] | null;
  /** 행을 누르면 상세로 (detail 이 있을 때만) */
  linkDetail: boolean;
  /** 크기 파라미터(size)로 페이지 수를 셀 때 한 페이지 개수 */
  pageSize: number;
}

export interface ComponentSettings {
  /** L1 API 함수 import 경로 (평면 구조 — 화면 파일 기준) */
  apiImportPath: string;
  /** 조회 훅 import 경로 (평면 구조). {domain} 치환 */
  queriesImportPath: string;
  /** sharedUI 폴더 경로 (예: @/shared/ui/sharedUI → @/shared/ui/sharedUI/Button) */
  sharedUiPath: string;
}
