import { cn, Input, Notice, PARAM_TONE, RowActions, Section, SelectBox, Toggle, ToolButton } from '@/shared/ui';
import { emptyParam, isFileType, paramInOptions, paramTypeOptions } from '@/entities/api';
import type { ApiFormModel } from '../../model/useApiForm';
import { ParamCounts } from '../parts/ParamCounts';

/** 위치를 헷갈리지 않게 — path · query · body 가 각각 무엇인지 */
const PLACE_NOTE =
  '위치: path = 무엇을 (주소 안 {productId} — 대상 하나) · query = 어떻게 (?page=1&sort=latest — 필터 · 정렬 · 페이지) · body = 보낼 내용 (POST · PUT · PATCH). path · query 값은 조회의 queryKey 에 들어가 값이 바뀌면 다시 조회합니다.';

/** ④ 파라미터 행 (위치별 색) */
export function ParamsSection({ f }: { f: ApiFormModel }) {
  const { v, set, setParam, moveParam, h } = f;
  return (
    <>
      <Section
        step={4}
        tone="violet"
        title="파라미터"
        sub={<ParamCounts params={v.params} />}
        aside={
          <ToolButton mode="tertiary" onClick={() => set('params', [...v.params, emptyParam({ in: v.method === 'GET' ? 'query' : 'query' })])}>
            + 추가
          </ToolButton>
        }
      >
        {v.params.length === 0 ? (
          <Notice items={['파라미터가 없는 API 라면 그대로 두세요.', 'path / query / body 위치를 지정하면 레벨별로 알맞게 전달 코드를 만듭니다.', PLACE_NOTE]} />
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-2xs text-gray-500">{PLACE_NOTE}</p>
            <ul className="flex flex-col gap-0.5 text-2xs text-[#d92d20]">
              <li>※ URL 분석으로 추가된 파라미터는 모두 "필수"입니다. 선택 파라미터는 필수 스위치를 꺼 주세요.</li>
              <li>※ 한 번만 나온 쿼리(예: ids=1)는 단일 값으로 잡힙니다. 여러 값을 받는다면 타입을 number[] / string[] 로 바꿔 주세요.</li>
            </ul>
            <div className="hidden md:grid param-grid text-2xs text-gray-600 font-semi pl-3 pr-1">
              <span>이름</span>
              <span>타입</span>
              <span>위치</span>
              <span className="text-center">필수</span>
              <span>설명</span>
              <span />
            </div>
            {v.params.map((p, i) => (
              <div
                key={p.id}
                className={cn('param-grid items-center p-2 md:py-1.5 md:pr-1 md:pl-2 rounded-lg border-l-4', PARAM_TONE[p.in].bar, PARAM_TONE[p.in].row)}
              >
                <Input value={p.name} onChange={(e) => setParam(p.id, { name: e.target.value })} placeholder={h.param} mono addClass={`ptext-${p.in}`} />
                <SelectBox name={`type-${p.id}`} value={p.type} options={paramTypeOptions(p.in)} onChange={(t) => setParam(p.id, { type: t })} />
                <SelectBox
                  name={`in-${p.id}`}
                  value={p.in}
                  options={paramInOptions(v.method)}
                  onChange={(where) => setParam(p.id, { in: where, required: where === 'path' ? true : p.required, ...(where !== 'body' && isFileType(p.type) ? { type: 'string' } : {}) })}
                />
                {/* 모바일은 "필수" 글자와 함께 (넓은 화면은 머리글이 있어 스위치만) */}
                <div className="flex items-center gap-2 md:justify-center">
                  <Toggle
                    size="sm"
                    checked={p.in === 'path' ? true : p.required}
                    disabled={p.in === 'path'}
                    onChange={(e) => setParam(p.id, { required: e.target.checked })}
                    aria-label={`${p.name || '파라미터'} 필수`}
                  />
                  <span className="md:hidden text-2xs text-gray-600" aria-hidden>
                    필수
                  </span>
                </div>
                <Input value={p.desc} onChange={(e) => setParam(p.id, { desc: e.target.value })} placeholder="설명" />
                <RowActions addClass="md:justify-start" first={i === 0} last={i === v.params.length - 1} onMove={(d) => moveParam(p.id, d)} onRemove={() => set('params', v.params.filter((x) => x.id !== p.id))} />
              </div>
            ))}
          </div>
        )}
        {v.method !== 'GET' && <span className="text-2xs text-gray-400">body 필드가 많으면 아래 "Request Body 예시"에 JSON 을 붙여넣는 편이 빠릅니다. 파일 업로드는 위치를 body 로 두고 타입을 File 로 고르면 FormData 로 보냅니다.</span>}
      </Section>
    </>
  );
}
