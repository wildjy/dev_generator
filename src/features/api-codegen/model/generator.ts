import { API_QUERY_ID } from '@/shared/config/storage';
import type { Generator } from '@/shared/lib/generator';
import { ApiForm } from '../ui/ApiForm';
import { ApiSettingsForm } from '../ui/ApiSettingsForm';
import { StructurePickerCompact } from '../ui/StructurePicker';
import { generateApi, generateApiStack } from '../lib/generate';
import { apiItemKey, apiItemLabel } from '@/entities/api';
import { validateApi } from '../lib/validate';
import { stackNeeds } from '../lib/related';
import { API_LEVELS } from './levels';
import { API_SAMPLES } from './samples';
import { type ApiInput, type ApiSettings, defaultApiInput, defaultApiSettings } from '@/entities/api';

export const apiQueryGenerator: Generator<ApiInput, ApiSettings> = {
  id: API_QUERY_ID,
  name: 'API → 타입 · 호출함수 · useQuery',
  description: 'API 주소와 Example Value 로 타입 / API 호출 함수 / useQuery·useMutation 훅을 생성',
  defaultInput: defaultApiInput,
  defaultSettings: defaultApiSettings,
  Form: ApiForm,
  SettingsForm: ApiSettingsForm,
  levels: API_LEVELS,
  generate: generateApi,
  validate: validateApi,
  samples: API_SAMPLES,
  generateMany: generateApiStack,
  itemKey: apiItemKey,
  itemLabel: apiItemLabel,
  FilesAside: StructurePickerCompact,
  stackNeeds,
  findItem: (name) => {
    const s = API_SAMPLES.find((x) => x.input().fnName === name);
    return s ? { input: s.input(), from: '예시' } : null;
  },
};
