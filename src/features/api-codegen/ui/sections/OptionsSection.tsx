import { ChipGroup, ChoiceCard, Field, Input, Notice, Section, SelectBox } from '@/shared/ui';
import { type ApiInput, kyRetryNote, queryOptionNotes } from '@/entities/api';
import { CACHE_MODES, GC_PRESETS, INFINITE_MODES, INTERVAL_PRESETS, KEY_STYLES, QUERY_PRESETS, queryPresetOf, RETRY_OPTIONS, STALE_PRESETS } from '../../model/constants';
import type { ApiFormModel } from '../../model/useApiForm';
import { keyPreview } from '../../lib/preview';
import { DurationField } from '../parts/DurationField';

/** ⑤ queryKey · useQuery 옵션 / useMutation 옵션 */
export function OptionsSection({ f }: { f: ApiFormModel }) {
  const { v, set, onChange, isMutation, h, infiniteAuto } = f;
  const preset = queryPresetOf(v);
  const notes = queryOptionNotes(v);
  const mutationNote = isMutation ? kyRetryNote(v) : '';
  const queryNames = v.params.filter((p) => p.in === 'query' && p.name.trim()).map((p) => p.name.trim());
  const pageDefault = v.infinite === 'cursor' ? 'cursor' : 'page';
  return (
    <>
      {!isMutation ? (
        <Section step={5} tone="teal" title="queryKey · useQuery 옵션" desc="queryKey 는 캐시 주소입니다. 파라미터가 바뀌면 키도 달라져야 합니다.">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2" role="radiogroup">
            {KEY_STYLES.map((k) => (
              <ChoiceCard key={k.value} on={v.keyStyle === k.value} title={k.label} hint={k.hint} onClick={() => set('keyStyle', k.value)}>
                <code className="block mt-1 text-[12px] text-gray-600 break-all font-mono">{keyPreview(v, k.value)}</code>
              </ChoiceCard>
            ))}
          </div>
          <div className="flex flex-col gap-1.5 pt-3 border-t border-gray-100">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm text-gray-800">조회 성격</span>
              <ChipGroup
                options={QUERY_PRESETS.map((p) => ({ value: p.value, label: p.label }))}
                value={preset?.value ?? ''}
                onChange={(id) => onChange({ ...v, ...QUERY_PRESETS.find((p) => p.value === id)!.set })}
              />
            </div>
            <p className="text-2xs text-gray-500">{preset?.hint ?? '아래에서 직접 고른 조합입니다. 칩을 누르면 staleTime ~ retry 다섯 개를 한 번에 채웁니다.'}</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <DurationField label="staleTime" value={v.staleTime} presets={STALE_PRESETS} customStart="1000 * 30" hint="이 시간 안에는 탭 복귀 · 재연결 · 재진입에도 다시 요청 안 함" onChange={(x) => set('staleTime', x)} />
            <DurationField label="gcTime" value={v.gcTime ?? ''} presets={GC_PRESETS} customStart="1000 * 60 * 15" hint="화면을 떠난 뒤 캐시를 보관하는 시간" onChange={(x) => set('gcTime', x)} />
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
            <DurationField label="refetchInterval" value={v.refetchInterval ?? ''} presets={INTERVAL_PRESETS} customStart="1000 * 15" hint="화면이 열려 있는 동안 주기적으로 다시 조회" onChange={(x) => set('refetchInterval', x)} />
            <Field label="retry" hint="실패했을 때 다시 요청하는 횟수">
              <SelectBox value={v.retry ?? ''} placeholder="기본값 (3번)" options={RETRY_OPTIONS} onChange={(x) => set('retry', x)} />
            </Field>
            <Field label="이전 데이터 유지" hint="조건 · 페이지가 바뀌는 동안 이전 목록을 보여 줌 (L2 이상)">
              <SelectBox
                value={v.keepPrevious ?? ''}
                placeholder="자동 (L5 만 유지)"
                options={[
                  { value: 'on', label: '유지 — 목록 · 검색' },
                  { value: 'off', label: '유지 안 함 — 상세 화면' },
                ]}
                onChange={(x) => set('keepPrevious', x as ApiInput['keepPrevious'])}
              />
            </Field>
            <Field label="추가 enabled 조건" hint={v.enabledByType === 'boolean' ? '훅 인자로 추가되고 true 일 때만 요청 — 팝업 열림 등 (L2 이상)' : '훅 인자로 추가되고 값이 있을 때만 요청 (L2 이상)'}>
              <Input mono value={v.enabledBy} onChange={(e) => set('enabledBy', e.target.value)} placeholder={v.enabledByType === 'boolean' ? 'isOpen' : 'userId'} />
            </Field>
            <Field label="조건 타입" hint="필수 파라미터는 적지 않아도 값이 있을 때만 요청">
              <SelectBox
                value={v.enabledByType ?? 'string'}
                options={[
                  { value: 'string', label: 'string — 값이 있을 때' },
                  { value: 'boolean', label: 'boolean — 참일 때' },
                ]}
                onChange={(x) => set('enabledByType', x)}
              />
            </Field>
            <Field label="이렇게 정한 이유 (주석)" hint="생성 코드의 옵션 위에 주석으로 남깁니다">
              <Input value={v.queryNote ?? ''} onChange={(e) => set('queryNote', e.target.value)} placeholder="응답할 때마다 열람 횟수가 1 늘어남" />
            </Field>
          </div>
          {!!notes.length && <Notice tone="warn" items={notes} />}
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
            <Input mono value={v.invalidateKeys} onChange={(e) => set('invalidateKeys', e.target.value)} placeholder={h.invalidate || 'fetchProducts, fetchProduct'} />
          </Field>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-2xs text-gray-500">무효화 키 방식</span>
            <ChipGroup
              options={KEY_STYLES.filter((k) => k.value === 'factory' || k.value === 'fnName' || k.value === 'domainPrefix' || k.value === 'hierarchical').map((k) => ({ value: k.value, label: k.label }))}
              value={v.keyStyle === 'factory' || v.keyStyle === 'domainPrefix' || v.keyStyle === 'hierarchical' ? v.keyStyle : 'fnName'}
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
                <Input mono value={v.cacheTarget ?? ''} onChange={(e) => set('cacheTarget', e.target.value)} placeholder="fetchProduct" />
              </Field>
            )}
          </div>
          {mutationNote && <Notice tone="info" items={[mutationNote]} />}
        </Section>
      )}
    </>
  );
}
