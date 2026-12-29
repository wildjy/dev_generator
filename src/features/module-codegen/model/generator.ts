import { apiItemKey } from '@/entities/api';
import { MODULE_ID } from '@/shared/config/storage';
import type { Generator } from '@/shared/lib/generator';
import { StructurePickerCompact } from '@/shared/ui';
import { generateSite } from '../lib/site';
import { validateSite } from '../lib/validate';
import { ModuleForm } from '../ui/ModuleForm';
import { ModuleSettingsForm } from '../ui/ModuleSettingsForm';
import { defaultModuleInput, defaultModuleSettings } from './defaults';
import { fixGrid } from './edit';
import { MODULE_LEVELS, MODULE_VARIANTS } from './levels';
import { MODULE_SAMPLES } from './samples';
import type { ModuleInput, ModuleSettings } from './types';

export const moduleGenerator: Generator<ModuleInput, ModuleSettings> = {
  id: MODULE_ID,
  name: '모듈 조립 — 사이트 초안',
  description: '페이지 여러 개와 공통 틀(헤더 · 햄버거 메뉴 · 푸터 · 하단 메뉴)을 한 번에 만든다. 격자에 레이아웃을 그리고 완성된 모듈을 끌어다 놓는다',
  defaultInput: defaultModuleInput,
  defaultSettings: defaultModuleSettings,
  Form: ModuleForm,
  SettingsForm: ModuleSettingsForm,
  levels: MODULE_LEVELS,
  generate: (input, settings, level, variants, project) => generateSite(input, settings, level, variants, project?.structure),
  validate: validateSite,
  apiKeyOf: (input) => {
    const api = Object.values(input.apis)[0];
    return api ? apiItemKey(api) : null;
  },
  samples: MODULE_SAMPLES,
  variants: MODULE_VARIANTS,
  FilesAside: StructurePickerCompact,
  steps: [{ label: '페이지 · 메뉴' }, { label: '레이아웃', full: true }],
  fixInput: fixGrid,
  emptyGuide: [
    '"예시" 에서 비슷한 사이트를 불러오거나, 페이지를 만들고 메뉴와 공통 틀(헤더 · 푸터 · 하단 메뉴)을 정합니다.',
    '"다음 단계" 에서 격자를 마우스로 끌어 영역을 그리고, 모듈을 끌어다 놓은 뒤 크기를 잡습니다.',
    '"출력" 을 누르면 코드가 나옵니다.',
    '"미리 보기" 에서 PC · 태블릿 · 모바일 너비로 실제 동작을 확인합니다.',
    '"모두 저장 (zip)" 으로 받아 Next.js(App Router) 프로젝트에 풀어 넣습니다.',
  ],
};
