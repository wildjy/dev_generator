/** API 고르기 드롭다운 (공통) — sharedUI DropSelect 위에 배지 · 메서드 표시 · 경로 */
import { MarkBadge, type MarkTone } from '../sharedUI/Badge/MarkBadge';
import { DropSelect, type DropSelectProps } from '../sharedUI/DropDown/DropSelect';
import { MethodPill } from './badges';

/** ApiSelect 항목 표시 — MarkBadge(상단 예시 드롭다운과 같은 배지) */
export interface ApiSelectMark {
  text: string;
  tone: MarkTone;
}
export interface ApiSelectOption<T extends string> {
  value: T;
  method: string;
  /** 호스트 뺀 경로 */
  path: string;
  marks?: ApiSelectMark[];
  /** 펼친 목록에서 경로 밑의 작은 글 — 추천 이유 · 고를 수 없는 이유 */
  desc?: string;
  disabled?: boolean;
}

/**
 * API 고르기 드롭다운 (공통) — 항목은 표시 배지 · 메서드 표시 · 경로만. 설명은 고른 뒤 쓰는 쪽에서 아래에 보여 준다.
 * "API 연동" 의 Swagger API 고르기 · "상태 · 폼" 의 API 가져오기가 같이 쓴다.
 * 상단 예시 드롭다운(SamplePicker)과 같은 형태 — 닫힌 상자는 한 줄(singleLine), 펼친 목록은 떠서(float) 자리를 차지하지 않는다 (목록 넓이도 같음: 모바일 상자 넓이, md 이상 40rem · 최대 92vw).
 * Section(overflow-hidden) 안에서도 잘리지 않게 Section 은 안의 드롭다운이 열려 있는 동안 overflow-visible.
 */
export function ApiSelect<T extends string>({ options, float = true, singleLine = true, addClass, ...props }: Omit<DropSelectProps<T>, 'options'> & { options: ApiSelectOption<T>[] }) {
  return (
    <DropSelect
      {...props}
      float={float}
      singleLine={singleLine}
      addClass={addClass}
      options={options.map((o) => ({
        value: o.value,
        label: o.path,
        desc: o.desc,
        disabled: o.disabled,
        lead: (
          <span className="flex flex-wrap items-center gap-1.5">
            {o.marks?.map((m) => (
              <MarkBadge key={m.text} tone={m.tone}>
                {m.text}
              </MarkBadge>
            ))}
            <MethodPill method={o.method} />
          </span>
        ),
      }))}
    />
  );
}
