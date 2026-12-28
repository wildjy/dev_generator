import { fixPurpose } from '@/entities/api';
import { API_QUERY_ID, MOCK_TEST_ID, workspaceKeys } from '@/shared/config/storage';
import type { Generator, Level } from '@/shared/lib/generator';
import { loadRaw } from '@/shared/lib/io';
import { StructurePickerCompact } from '@/shared/ui';
import { generateMock, mockKey } from '../lib/generate';
import { validateMock } from '../lib/validate';
import { MockInputForm } from '../ui/MockInputForm';
import { MockSettingsForm } from '../ui/MockSettingsForm';
import { MOCK_LEVELS, MOCK_VARIANTS } from './constants';
import { defaultMockInput, defaultMockSettings } from './defaults';
import { MOCK_SAMPLES } from './samples';
import type { MockInput, MockSettings } from './types';

export const mockGenerator: Generator<MockInput, MockSettings> = {
  id: MOCK_TEST_ID,
  name: '목 데이터 · 테스트 — API 함수 · 훅을 서버 없이 시험',
  description: '1단계 응답 예시로 목 데이터와 요청 처리(MSW · fetch 대역)를 만들고, API 함수 · 훅이 맞는 요청을 보내고 오류를 전하는지 확인하는 테스트(Vitest · Jest)를 생성',
  defaultInput: defaultMockInput,
  fixInput: (v) => ({ ...v, apis: v.apis.map(fixPurpose) }),
  defaultSettings: defaultMockSettings,
  Form: MockInputForm,
  SettingsForm: MockSettingsForm,
  levels: MOCK_LEVELS,
  generate: (input, settings, level, variants, project) => {
    const r = generateMock(input, settings, level, variants, project?.structure);
    // 테스트는 1단계가 만든 함수 · 훅을 부른다 — 레벨이 다르면 이름 · 인자 모양이 달라 맞지 않는다
    const made = loadRaw<Level | null>(workspaceKeys(API_QUERY_ID).level, null);
    return made && made !== level ? { ...r, warnings: [...r.warnings, `1단계는 L${made} 로 두었습니다 — 함수 · 훅의 인자 모양이 레벨마다 다르니 1단계도 L${level} 로 출력해 쓰세요.`] } : r;
  },
  validate: validateMock,
  apiKeyOf: mockKey,
  samples: MOCK_SAMPLES,
  variants: MOCK_VARIANTS,
  FilesAside: StructurePickerCompact,
  emptyGuide: [
    '1단계 "API 연동" 에서 API 를 출력해 쌓습니다 (또는 위 "예시" 를 불러옵니다).',
    '① 에서 시험할 API 를 고릅니다. 목 데이터는 1단계 응답 예시, 보낼 값은 1단계 요청 값의 예시를 씁니다.',
    '"출력" 을 누른 뒤 목 방식(MSW · fetch 대역)과 테스트 도구(Vitest · Jest)를 고릅니다.',
    '1단계와 같은 레벨로 출력해 1단계 코드와 함께 프로젝트에 넣고, 설정 파일 첫 줄의 패키지를 설치해 실행합니다.',
  ],
};
