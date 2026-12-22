import { API_QUERY_ID } from '@/shared/config/storage';
import type { Generator, ProjectInfo } from '@/shared/lib/generator';
import { StructurePickerCompact } from '@/shared/ui';
import { ApiForm } from '../ui/ApiForm';
import { ApiSettingsForm } from '../ui/ApiSettingsForm';
import { generateApi, generateApiStack } from '../lib/generate';
import { apiItemKey, apiItemLabel } from '@/entities/api';
import { validateApi } from '../lib/validate';
import { stackNeeds } from '../lib/related';
import { API_LEVELS } from './levels';
import { API_SAMPLES } from './samples';
import { type ApiInput, type ApiSettings, defaultApiInput, defaultApiSettings, fixPurpose } from '@/entities/api';

const withStructure = (s: ApiSettings, project?: ProjectInfo): ApiSettings => (project ? { ...s, structure: project.structure } : s);

export const apiQueryGenerator: Generator<ApiInput, ApiSettings> = {
  id: API_QUERY_ID,
  name: 'API → 타입 · 호출함수 · useQuery',
  description: 'API 주소와 Example Value 로 타입 / API 호출 함수 / useQuery·useMutation 훅을 생성',
  defaultInput: defaultApiInput,
  defaultSettings: defaultApiSettings,
  Form: ApiForm,
  SettingsForm: ApiSettingsForm,
  levels: API_LEVELS,
  // 폴더 구조는 프레임 공통 값(project) — 설정에 넣어 생성 함수에 넘긴다 (생성 함수는 settings.structure 만 본다)
  generate: (input, settings, level, _v, project) => generateApi(input, withStructure(settings, project), level),
  fixInput: fixPurpose,
  validate: validateApi,
  samples: API_SAMPLES,
  generateMany: (inputs, settings, level, _v, project) => generateApiStack(inputs, withStructure(settings, project), level),
  itemKey: apiItemKey,
  itemLabel: apiItemLabel,
  FilesAside: StructurePickerCompact,
  stackNeeds,
  findItem: (name) => {
    const s = API_SAMPLES.find((x) => x.input().fnName === name);
    return s ? { input: s.input(), from: '예시' } : null;
  },
};
