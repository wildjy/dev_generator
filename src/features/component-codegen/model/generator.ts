import { analyzeScreen, apiItemKey, refreshScreenLabels } from '@/entities/api';
import type { Generator } from '@/shared/lib/generator';
import { StructurePickerCompact } from '@/shared/ui';
import { generateComponent } from '../lib/generate';
import { validateComponent } from '../lib/validate';
import { ComponentInputForm } from '../ui/ComponentInputForm';
import { ComponentSettingsForm } from '../ui/ComponentSettingsForm';
import { COMPONENT_LEVELS, COMPONENT_VARIANTS } from './constants';
import { cardsOnly, defaultComponentInput, defaultComponentSettings } from './defaults';
import { COMPONENT_SAMPLES } from './samples';
import type { ComponentInput, ComponentSettings } from './types';

/** "UI 컴포넌트" 생성기 id (메뉴 generatorId · 저장 키 바탕) */
export const COMPONENT_ID = 'component';

export const componentGenerator: Generator<ComponentInput, ComponentSettings> = {
  id: COMPONENT_ID,
  name: 'UI 컴포넌트 — 목록 · 상세 · 입력 화면',
  description: '1단계 API 를 분석해 sharedUI(또는 Tailwind)로 조립한 목록(표 · 카드 · 페이지 번호 · 위 검색 조건) · 상세(항목 : 값 표 · 카드) · 입력(2단계 폼 훅) 화면을 생성',
  defaultInput: defaultComponentInput,
  fixInput: refreshScreenLabels,
  defaultSettings: defaultComponentSettings,
  Form: ComponentInputForm,
  SettingsForm: ComponentSettingsForm,
  levels: COMPONENT_LEVELS,
  // 폴더 구조는 프레임 공통 값(project) — 1 · 2단계와 같은 구조로 파일 경로 · import 를 정한다
  generate: (input, settings, level, variants, project) => generateComponent(input, settings, level, variants, project?.structure),
  validate: validateComponent,
  apiKeyOf: (input) => (input.api ? apiItemKey(input.api) : null),
  samples: COMPONENT_SAMPLES,
  variants: COMPONENT_VARIANTS,
  // 표 · 카드 모양은 목록 · 상세 화면에서 쓴다 — 입력 · 이미지 화면에는 안내만
  variantsFor: (input) => {
    const kind = input.api ? analyzeScreen(input.api).kind : null;
    const where = kind === 'form' ? '입력 화면' : kind === 'file' ? '이미지 · 파일 화면' : null;
    const note = where ? `${where}에는 쓰이지 않습니다 (목록 · 상세 화면의 표 · 카드)` : cardsOnly(input) ? '객체 · 하위 목록의 안쪽 값까지 보이는 목록은 카드로 그립니다 — 표로 보려면 ③ 의 "2단계 결과 화면처럼 모두 보이기" 를 끄세요' : null;
    return note ? COMPONENT_VARIANTS.map((g) => (g.key === 'shape' ? { ...g, unusedNote: note } : g)) : COMPONENT_VARIANTS;
  },
  FilesAside: StructurePickerCompact,
  emptyGuide: [
    '1단계 "API 연동" 에서 API 를 출력해 쌓습니다 (또는 위 "예시" 를 불러옵니다). 입력 화면 · 검색 조건은 2단계 "상태 · 폼" 도 같은 API 로 출력합니다.',
    '① 에서 그 API 를 골라 "가져오기" — 응답을 분석해 화면 종류(목록 · 상세 · 입력)와 열 · 입력칸이 채워집니다.',
    '② 판단 근거를 보고 이름을 정하고, ③ 화면 설계표에서 열 · 라벨 · 역할 · 순서 · 배지 라벨 / 색을 고친 뒤 "출력".',
    '레벨 · UI 키트(sharedUI / Tailwind) · 모양(표 / 카드 — 목록 · 상세) 탭으로 결과를 고릅니다.',
  ],
};
