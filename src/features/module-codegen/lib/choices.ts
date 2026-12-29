/** 모듈에 고를 수 있는 API 모으기 */
import { type ApiInput, apiItemKey, loadApiStack, SCREEN_SAMPLES } from '@/entities/api';
import { stripOrigin } from '@/shared/lib/url';
import { SITE_SAMPLE_APIS } from '../model/sampleApis';

const S = SCREEN_SAMPLES;
const EXAMPLES: ApiInput[] = [...Object.values(SITE_SAMPLE_APIS), S.fetchProducts, S.fetchProduct, S.createProduct, S.updateProduct, S.deleteProduct, S.fetchOrders, S.fetchOrderDetail, S.fetchReviews, S.createReview, S.fetchDashboardSummary, S.fetchMemberPhones];
export const apiPath = (a: ApiInput) => stripOrigin(a.url.replace(/^[A-Z]+\s+/, '')).split('?')[0];

/** 고를 수 있는 API — 1단계에 쌓은 것 · 이 사이트가 쓰는 것 · 예시 순서 (같은 것은 앞의 것만) */
export interface Choice {
  api: ApiInput;
  example: boolean;
}
export function apiChoices(site: Record<string, ApiInput>): Choice[] {
  const out = new Map<string, Choice>();
  const samples = new Set(EXAMPLES.map(apiItemKey));
  const add = (list: ApiInput[], from: 'stack' | 'site' | 'sample') => {
    for (const api of list) {
      const k = apiItemKey(api);
      if (!out.has(k)) out.set(k, { api, example: from !== 'stack' && samples.has(k) });
    }
  };
  add(loadApiStack(), 'stack');
  add(Object.values(site), 'site');
  add(EXAMPLES, 'sample');
  return [...out.values()];
}
