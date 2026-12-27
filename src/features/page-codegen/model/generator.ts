import { apiItemKey, refreshScreenLabels, savedScreen } from '@/entities/api';
import { COMPONENT_ID, PAGE_ID, workspaceKeys } from '@/shared/config/storage';
import type { Generator, Level } from '@/shared/lib/generator';
import { loadRaw } from '@/shared/lib/io';
import { StructurePickerCompact } from '@/shared/ui';
import { generatePage } from '../lib/generate';
import { validatePage } from '../lib/validate';
import { PageInputForm } from '../ui/PageInputForm';
import { PageSettingsForm } from '../ui/PageSettingsForm';
import { PAGE_LEVELS, PAGE_VARIANTS } from './constants';
import { defaultPageInput, defaultPageSettings } from './defaults';
import { PAGE_SAMPLES } from './samples';
import { type PageInput, type PageSettings, SLOTS } from './types';

/** 예전에 저장한 묶음 — 영어 설명 라벨을 새 규칙으로 */
const fixPage = (v: PageInput): PageInput => SLOTS.reduce((acc, s) => (acc[s] ? { ...acc, [s]: refreshScreenLabels(acc[s]) } : acc), v);

export const pageGenerator: Generator<PageInput, PageSettings> = {
  id: PAGE_ID,
  name: '페이지 조립 — 목록 · 상세 · 등록 · 수정 페이지',
  description: '3단계 화면을 Next.js App Router 의 주소에 놓고 잇는다 (행 → 상세 페이지 · 레이어 팝업, 등록 → 목록, 상세 → 수정 · 삭제). 아코디언 · 슬라이더 같은 sharedUI 블록도 넣는다. 라우트 파일 · 페이지 컴포넌트 · 경로 상수를 생성',
  defaultInput: defaultPageInput,
  fixInput: fixPage,
  defaultSettings: defaultPageSettings,
  Form: PageInputForm,
  SettingsForm: PageSettingsForm,
  levels: PAGE_LEVELS,
  generate: (input, settings, level, variants, project) => {
    const r = generatePage(input, settings, level, variants, project?.structure);
    // 화면은 3단계가 만든 파일을 그대로 가져온다 — 레벨이 다르면 받는 props 모양이 달라 타입 오류가 난다
    const made = loadRaw<Level | null>(workspaceKeys(COMPONENT_ID).level, null);
    // 화면 코드를 함께 출력하면 같은 레벨로 나온다
    const uses = !input.withScreens && SLOTS.some((s) => input[s]?.api && savedScreen(input[s].api));
    return uses && made && made !== level ? { ...r, warnings: [...r.warnings, `3단계는 L${made} 로 두었습니다 — 화면이 받는 값의 모양이 레벨마다 다르니 3단계도 L${level} 로 출력해 쓰세요.`] } : r;
  },
  validate: validatePage,
  apiKeyOf: (input) => {
    const api = SLOTS.map((s) => input[s]?.api).find(Boolean);
    return api ? apiItemKey(api) : null;
  },
  samples: PAGE_SAMPLES,
  variants: PAGE_VARIANTS,
  FilesAside: StructurePickerCompact,
  emptyGuide: [
    '1단계에 목록 · 상세 · 등록 · 수정 · 삭제 API 를 쌓고, 3단계 "UI 컴포넌트" 에서 각 화면을 출력합니다 (또는 위 "예시" 를 불러옵니다).',
    '① 에서 첫 화면이 될 목록을 고르면 이어질 상세 · 등록 · 수정 · 삭제를 찾아 채웁니다. 바꾸거나 뺄 수 있습니다.',
    '② 주소와 제목, ③ 상세를 여는 방법(페이지 · 레이어 팝업)과 등록 · 수정한 뒤 갈 곳을 정합니다.',
    '④ 목록 기능(검색 · 탭 · 정렬 · 페이지 번호)을 켜고 끄고, ⑤ 아코디언 · 슬라이더 · 안내 상자 · 툴팁을 넣은 뒤 "출력".',
    'Next.js App Router 용입니다. 전체 레이아웃(메뉴 · 로그인 확인)과 QueryClientProvider 는 프로젝트의 app/layout 에 있어야 합니다.',
  ],
};
