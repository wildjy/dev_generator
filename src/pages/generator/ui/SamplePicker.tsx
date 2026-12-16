import { useMemo } from 'react';
import { cn, DropSelect, MethodPill } from '@/shared/ui';
import type { AnyGenerator, StackNeed } from '@/shared/lib/generator';

/** 예시 이름 나누기 — '필수 · 로그인 (설명)' · 'GET · 조회 │ 상품 목록 (설명)' · '입력 폼 │ 상품 등록 (설명)' */
function parseName(name: string) {
  let rest = name;
  let group = '';
  const bar = rest.indexOf('│');
  if (bar >= 0) {
    group = rest.slice(0, bar).trim();
    rest = rest.slice(bar + 1).trim();
  } else if (rest.startsWith('필수 · ')) {
    group = '필수';
    rest = rest.slice('필수 · '.length);
  }
  const m = /^(.*?)\s*\((.*)\)\s*$/.exec(rest);
  return { group, title: (m ? m[1] : rest).trim(), desc: m ? m[2] : '' };
}

/** 예시 입력에서 함수명 · 메서드 (API 연동 = 입력 그대로, 상태 · 폼 = 가져온 API) */
function codeOf(input: unknown): { fn: string; method: string } {
  const o = (input ?? {}) as { fnName?: string; method?: string; api?: { fnName?: string; method?: string } };
  return { fn: o.fnName || o.api?.fnName || '', method: o.method || o.api?.method || '' };
}

/** 지금 입력이 어느 예시인지 — 그대로면 그 예시, 고쳤어도 함수명 · 주소가 같으면, 함수명이 하나뿐이면 그 예시. 없으면 -1 */
function matchSample(samples: AnyGenerator['samples'], current: unknown): number {
  if (current == null) return -1;
  const cur = codeOf(current);
  if (!cur.fn) return -1;
  const all = samples.map((s) => s.input());
  const exact = all.findIndex((x) => JSON.stringify(x) === JSON.stringify(current));
  if (exact >= 0) return exact;
  const url = (x: unknown) => {
    const o = (x ?? {}) as { url?: string; api?: { url?: string } };
    return o.url || o.api?.url || '';
  };
  const same = all.map((x, i) => (codeOf(x).fn === cur.fn ? i : -1)).filter((i) => i >= 0);
  const byUrl = same.filter((i) => url(all[i]) === url(current));
  if (byUrl.length) return byUrl[0];
  return same.length === 1 ? same[0] : -1;
}

/**
 * 툴바 "예시 불러오기" — 펼치면 예시마다 [필수] (빨강) · 메서드 · 이름 · 함수명(login · getOrder …) · 설명.
 * 쌓인 API 가 필요로 하는 예시는 ⚠ 필요 / ⚠ 권장 으로 맨 위에.
 * 넓이: 모바일은 한 줄 전체, sm 이상은 고른 API 에 맞춰 (최소 200px · 최대 36rem).
 * 닫힌 상자는 설명 없이 한 줄(툴바 버튼과 같은 높이), 지금 입력창의 API 를 보여 준다 — 예시를 고르거나 쌓인 API 칩을 누르면 그 API 로 (예시에 없는 API 면 "예시 불러오기…").
 */
export function SamplePicker({ samples, needs, current, onPick }: { samples: AnyGenerator['samples']; needs: StackNeed[]; current: unknown; onPick: (i: number) => void }) {
  const selected = useMemo(() => matchSample(samples, current), [samples, current]);
  const rows = samples.map((s, i) => {
    const p = parseName(s.name);
    const c = codeOf(s.input());
    const need = c.fn ? needs.find((n) => n.name === c.fn) : undefined;
    return { i, p, c, need, rank: need ? (need.required ? 0 : 1) : 2 };
  });
  rows.sort((a, b) => a.rank - b.rank || a.i - b.i);
  const group = (g: string) =>
    g === '필수' ? (
      <span className="sp-group rounded bg-red-30 px-1.5 py-0.5 text-2xs font-bold text-white">필수</span>
    ) : g ? (
      <span className="sp-group rounded bg-grayBlue-100 px-1.5 py-0.5 text-2xs font-semi text-gray-700">{g.replace(/^(GET|POST|PUT|PATCH|DELETE) · /, '')}</span>
    ) : null;
  return (
    <DropSelect
      float
      singleLine
      value={selected >= 0 ? String(selected) : ''}
      placeholder="예시 불러오기…"
      addClass={cn(
        'w-full sm:w-auto sm:min-w-[200px] sm:max-w-[min(36rem,60vw)] shrink-0',
        // 모바일 닫힌 상자 — 글자를 한 단계 줄이고 간격 · 화살표 자리를 좁히고 묶음 배지(필수 · 조회 · 변경)는 숨겨 말줄임(…)을 덜 생기게 (펼친 목록은 그대로)
        '[&_[role=combobox]>button_.sp-title]:text-xs [&_[role=combobox]>button_.ds-label]:text-xs [&_[role=combobox]>button_.sp-lead]:gap-1 [&_[role=combobox]>button_.ds-row]:gap-x-1.5 [&_[role=combobox]>button]:!pl-2.5 [&_[role=combobox]>button]:!pr-7 [&_[role=combobox]>button_.sp-group]:hidden',
        'sm:[&_[role=combobox]>button_.sp-title]:text-sm sm:[&_[role=combobox]>button_.ds-label]:text-sm sm:[&_[role=combobox]>button_.sp-lead]:gap-1.5 sm:[&_[role=combobox]>button_.ds-row]:gap-x-2 sm:[&_[role=combobox]>button]:!pl-3 sm:[&_[role=combobox]>button]:!pr-9 sm:[&_[role=combobox]>button_.sp-group]:inline',
      )}
      options={rows.map(({ i, p, c, need }) => ({
        value: String(i),
        lead: (
          <span className="sp-lead flex flex-wrap items-center gap-1.5">
            {need && (
              <span className={cn('rounded px-1.5 py-0.5 text-2xs font-bold', need.required ? 'bg-red-90 text-red-20 ring-1 ring-red-30' : 'bg-[#fff7e6] text-[#8a5a00] ring-1 ring-[#f5c46b]')}>
                ⚠ {need.required ? '필요' : '권장'}
              </span>
            )}
            {group(p.group)}
            {c.method && <MethodPill method={c.method} />}
            <span className="sp-title text-sm font-semi text-gray-900">{p.title}</span>
            {i === selected && <span className="[button_&]:hidden rounded bg-blue-800 px-1.5 py-0.5 text-2xs font-bold text-white">✓ 입력 중</span>}
          </span>
        ),
        label: c.fn,
        desc: [need ? `${need.by.join(' · ')} 이(가) 필요로 함 — ` : '', p.desc].join(''),
      }))}
      onChange={(v) => onPick(Number(v))}
    />
  );
}
