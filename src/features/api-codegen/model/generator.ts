import type { Generator } from '@/shared/lib/generator';
import { ApiForm, ApiSettingsForm } from '../ui/ApiForm';
import { API_LEVELS, API_SAMPLES, apiItemKey, apiItemLabel, generateApi, generateApiStack, validateApi } from '../lib/generate';
import { type ApiInput, type ApiSettings, defaultApiInput, defaultApiSettings } from '@/entities/api';

export const apiQueryGenerator: Generator<ApiInput, ApiSettings> = {
  id: 'api-query',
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
};
