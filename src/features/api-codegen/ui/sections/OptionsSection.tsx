import { ChipGroup, cn, Field, Input, Notice, Section, SelectBox } from '@/shared/ui';
import type { ApiInput } from '@/entities/api';
import { CACHE_MODES, INFINITE_MODES, KEY_STYLES, STALE_PRESETS } from '../../model/constants';
import type { ApiFormModel } from '../../model/useApiForm';
import { keyPreview } from '../../lib/preview';

/** ⑤ queryKey · useQuery 옵션 / useMutation 옵션 */
export function OptionsSection({ f }: { f: ApiFormModel }) {
  const { v, set, isMutation, h, staleIsPreset, infiniteAuto } = f;
  const queryNames = v.params.filter((p) => p.in === 'query' && p.name.trim()).map((p) => p.name.trim());
  const pageDefault = v.infinite === 'cursor' ? 'cursor' : 'page';
  return (
    <>
      {!isMutation ? (
        <Section step={5} tone="teal" title="queryKey · useQuery 옵션" desc="queryKey 는 캐시 주소입니다. 파라미터가 바뀌면 키도 달라져야 합니다.">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2" role="radiogroup">
            {KEY_STYLES.map((k) => {
              const on = v.keyStyle === k.value;
              return (
                <button
                  key={k.value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => set('keyStyle', k.value)}
                  className={cn(
                    'text-left px-3 py-2 rounded-lg border transition-colors',
                    on ? 'border-blue-800 bg-blue-50' : 'border-gray-200 bg-white hover:border-gray-400',
                  )}
                >
                  <span className={cn('text-sm', on ? 'text-blue-800 font-semi' : 'text-gray-800')}>{k.label}</span>
                  <span className="ml-2 text-2xs text-gray-400">{k.hint}</span>
                  <code className="block mt-1 text-[12px] text-gray-600 break-all font-mono">{keyPreview(v, k.value)}</code>
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Field label="staleTime" hint={!staleIsPreset && v.staleTime ? 'ms 단위 식을 그대로 입력' : undefined}>
              <SelectBox
                value={staleIsPreset ? v.staleTime : '__custom'}
                options={STALE_PRESETS.filter((s) => s.value !== '')}
                placeholder={STALE_PRESETS[0].label}
                onChange={(val) => set('staleTime', val === '__custom' ? '1000 * 30' : val)}
              />
              {!staleIsPreset && <Input mono value={v.staleTime} onChange={(e) => set('staleTime', e.target.value)} placeholder="1000 * 30" />}
            </Field>
            <Field label="refetchOnWindowFocus">
              <SelectBox
                value={v.refetchOnWindowFocus === 'default' ? '' : v.refetchOnWindowFocus}
                placeholder="기본값 (true)"
                options={[
                  { value: 'false', label: 'false — 탭 복귀 시 재요청 안 함' },
                  { value: 'true', label: 'true — 명시' },
                ]}
                onChange={(val) => set('refetchOnWindowFocus', (val || 'default') as ApiInput['refetchOnWindowFocus'])}
              />
            </Field>
            <Field label="추가 enabled 조건" hint="훅 인자로 추가되고 값이 있을 때만 요청">
              <Input mono value={v.enabledBy} onChange={(e) => set('enabledBy', e.target.value)} placeholder="userId" />
            </Field>
          </div>
          {v.method === 'GET' && (
            <div className="flex flex-col gap-3 pt-3 border-t border-gray-100">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm text-gray-800">무한 스크롤</span>
                <span className="text-2xs text-gray-400">useInfiniteQuery 훅을 함께 만듭니다 (L2 이상)</span>
                <ChipGroup options={INFINITE_MODES} value={v.infinite ?? ''} onChange={(m) => set('infinite', m)} />
              </div>
              {v.infinite && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <Field label={v.infinite === 'page' ? '페이지 번호 파라미터' : '커서 파라미터'} hint="쿼리 파라미터 중에서 고릅니다">
                      <SelectBox
                        value={v.infiniteParam || (queryNames.includes(pageDefault) ? pageDefault : '')}
                        placeholder="쿼리 파라미터 선택"
                        options={queryNames.map((n) => ({ value: n, label: n }))}
                        onChange={(val) => set('infiniteParam', val)}
                      />
                    </Field>
                    {v.infinite === 'page' && (
                      <Field label="첫 페이지 번호" hint="0부터 세는 API 면 0">
                        <Input mono value={v.infiniteStart ?? ''} onChange={(e) => set('infiniteStart', e.target.value)} placeholder="1" />
                      </Field>
                    )}
                    <Field label="다음 페이지 판단식" hint={infiniteAuto?.how ? `비우면 자동: ${infiniteAuto.how}` : 'lastPage · allPages · lastPageParam 을 쓸 수 있습니다'} addClass={v.infinite === 'page' ? '' : 'md:col-span-2'}>
                      <Input mono value={v.infiniteNext ?? ''} onChange={(e) => set('infiniteNext', e.target.value)} placeholder={infiniteAuto?.next || 'lastPage.hasNext ? lastPageParam + 1 : undefined'} />
                    </Field>
                  </div>
                  {!!infiniteAuto?.warnings.length && <Notice tone="warn" items={infiniteAuto.warnings} />}
                </>
              )}
            </div>
          )}
        </Section>
      ) : (
        <Section step={5} tone="rose" title="useMutation 옵션" desc="저장 후 다시 불러와야 하는 조회 API 를 적으면 성공 시 캐시를 무효화합니다. (L3 이상)">
          <Field label="무효화할 조회 함수명 (쉼표 구분)">
            <Input mono value={v.invalidateKeys} onChange={(e) => set('invalidateKeys', e.target.value)} placeholder={h.invalidate || 'getProducts, getProduct'} />
          </Field>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-2xs text-gray-500">무효화 키 방식</span>
            <ChipGroup
              options={KEY_STYLES.filter((k) => k.value === 'fnName' || k.value === 'domainPrefix' || k.value === 'hierarchical').map((k) => ({ value: k.value, label: k.label }))}
              value={v.keyStyle === 'domainPrefix' || v.keyStyle === 'hierarchical' ? v.keyStyle : 'fnName'}
              onChange={(k) => set('keyStyle', k)}
            />
          </div>
          <div className="flex flex-col gap-3 pt-3 border-t border-gray-100">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm text-gray-800">캐시 직접 갱신</span>
              <span className="text-2xs text-gray-400">다시 불러오기 전에 화면을 바로 바꿉니다 (L4 이상)</span>
              <ChipGroup options={CACHE_MODES} value={v.cacheMode ?? ''} onChange={(m) => set('cacheMode', m)} />
            </div>
            {v.cacheMode && (
              <Field
                label="갱신할 조회 함수명"
                hint={v.cacheMode === 'setData' ? '서버가 돌려준 변경 후 결과(응답)를 그 조회 캐시에 그대로 넣습니다 — 응답 타입이 그 조회와 같아야 합니다 (예: 수정 → 상세 조회). 조회 API 를 먼저 쌓아 두세요.' : '응답을 기다리지 않고 보낸 요청 값을 그 조회 캐시에 먼저 합치고, 실패하면 되돌립니다. 조회 API 를 먼저 쌓아 두세요.'}
              >
                <Input mono value={v.cacheTarget ?? ''} onChange={(e) => set('cacheTarget', e.target.value)} placeholder="getProduct" />
              </Field>
            )}
          </div>
        </Section>
      )}
    </>
  );
}
