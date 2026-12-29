import { useMemo } from 'react';
import { type ApiInput, apiItemKey, loadApiStack, SCREEN_SAMPLES } from '@/entities/api';

import { stripOrigin } from '@/shared/lib/url';
import { ApiSelect, Field, ToolButton } from '@/shared/ui';
import { SITE_SAMPLE_APIS } from '../model/sampleApis';

const S = SCREEN_SAMPLES;
const EXAMPLES: ApiInput[] = [...Object.values(SITE_SAMPLE_APIS), S.fetchProducts, S.fetchProduct, S.createProduct, S.updateProduct, S.deleteProduct, S.fetchOrders, S.fetchOrderDetail, S.fetchReviews, S.createReview, S.fetchDashboardSummary, S.fetchMemberPhones];
export const apiPath = (a: ApiInput) => stripOrigin(a.url.replace(/^[A-Z]+\s+/, '')).split('?')[0];

/** 고를 수 있는 API — 1단계에 쌓은 것 · 이 사이트가 쓰는 것 · 예시 순서 (같은 것은 앞의 것만) */
export function apiChoices(site: Record<string, ApiInput>): { api: ApiInput; example: boolean }[] {
  const out = new Map<string, { api: ApiInput; example: boolean }>();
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

/** API 자리 하나 — 고를 수 없는 것은 이유와 함께 막는다 */
export function ApiPick({ label, hint, value, site, reason, onPick, onClear }: { label: string; hint?: string; value: string; site: Record<string, ApiInput>; reason: (a: ApiInput) => string | null; onPick: (a: ApiInput) => void; onClear?: () => void }) {
  const choices = apiChoices(site);
  const options = useMemo(
    () =>
      choices
        .map(({ api, example }) => ({ api, example, why: reason(api) }))
        .sort((a, b) => Number(!!a.why) - Number(!!b.why))
        .map(({ api, example, why }) => ({ value: apiItemKey(api), method: api.method, path: apiPath(api), desc: why ?? api.description, disabled: !!why, marks: example ? [{ text: '예시', tone: 'muted' as const }] : undefined })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [choices.map((c) => apiItemKey(c.api)).join(), value, site],
  );
  return (
    <Field label={label} hint={hint}>
      <div className="flex items-start gap-2">
        <ApiSelect value={value} placeholder="API 선택" options={options} disabled={!options.some((o) => !o.disabled)} onChange={(k) => onPick(choices.find((c) => apiItemKey(c.api) === k)!.api)} addClass="min-w-0 flex-1" />
        {onClear && value && (
          <ToolButton addClass="h-10 shrink-0 md:h-10 lg:h-10" onClick={onClear} aria-label={`${label} 빼기`}>
            빼기
          </ToolButton>
        )}
      </div>
    </Field>
  );
}
