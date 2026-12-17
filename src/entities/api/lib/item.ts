import type { ApiInput } from '../model/types';
import { camelCase } from './naming';

/** 쌓기 목록에서 같은 API 로 보는 기준 (도메인 + 함수명) */
export const apiItemKey = (input: ApiInput) => `${camelCase(input.domain) || 'common'}.${camelCase(input.fnName) || 'callApi'}`;
export const apiItemLabel = (input: ApiInput) => `${input.method} ${camelCase(input.fnName) || 'callApi'}`;
