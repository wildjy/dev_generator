import { DEFAULT_STRUCTURE } from '@/shared/config/structure';
import type { ApiInput, ApiSettings, ParamRow } from './types';

/** 파라미터 행 id — 화면에서 행을 구분하는 용도 */
let seq = 0;
export const newParamId = () => `p${Date.now().toString(36)}${(seq++).toString(36)}`;

export const emptyParam = (partial: Partial<ParamRow> = {}): ParamRow => ({
  id: newParamId(),
  name: '',
  type: 'string',
  in: 'query',
  required: true,
  desc: '',
  ...partial,
});

export const defaultApiInput = (): ApiInput => ({
  url: '',
  method: 'GET',
  purpose: 'query',
  domain: 'common',
  fnName: '',
  hookName: '',
  description: '',
  params: [],
  keyStyle: 'factory',
  staleTime: '',
  refetchOnWindowFocus: 'default',
  enabledBy: '',
  enabledByType: 'string',
  gcTime: '',
  refetchInterval: '',
  retry: '',
  keepPrevious: '',
  queryNote: '',
  invalidateKeys: '',
  infinite: '',
  infiniteParam: '',
  infiniteStart: '',
  infiniteNext: '',
  cacheMode: '',
  cacheTarget: '',
  typeName: '',
  responseKind: 'auto',
  responseExample: '',
  unwrapKey: '',
  bodyExample: '',
});

export const defaultApiSettings = (): ApiSettings => ({
  structure: DEFAULT_STRUCTURE,
  apiClientImport: "import apiClient from '@/shared/api';",
  apiClientCall: 'apiClient()',
  typesImportPath: '../model/{domain}.types',
  apiImportPath: '../api',
  stripPrefix: '',
  errorType: 'Error',
  errorImport: '',
  sharedUiPath: '@/shared/ui/sharedUI',
});
