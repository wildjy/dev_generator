import { useState } from 'react';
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

/**
 * 툴바 "예시 불러오기" — 펼치면 예시마다 [필수] (빨강) · 메서드 · 이름 · 함수명(login · getOrder …) · 설명.
 * 쌓인 API 가 필요로 하는 예시는 ⚠ 필요 / ⚠ 권장 으로 맨 위에.
 */
export function SamplePicker({ samples, needs, onPick }: { samples: AnyGenerator['samples']; needs: StackNeed[]; onPick: (i: number) => void }) {
  /** 고른 뒤 닫힌 상자는 다시 "예시 불러오기…" 로 (불러오기 버튼처럼) */
  const [reset, setReset] = useState(0);
  const rows = samples.map((s, i) => {
    const p = parseName(s.name);
    const c = codeOf(s.input());
    const need = c.fn ? needs.find((n) => n.name === c.fn) : undefined;
    return { i, p, c, need, rank: need ? (need.required ? 0 : 1) : 2 };
  });
  rows.sort((a, b) => a.rank - b.rank || a.i - b.i);
  const group = (g: string) =>
    g === '필수' ? (
      <span className="rounded bg-red-30 px-1.5 py-0.5 text-2xs font-bold text-white">필수</span>
    ) : g ? (
      <span className="rounded bg-grayBlue-100 px-1.5 py-0.5 text-2xs font-semi text-gray-700">{g.replace(/^(GET|POST|PUT|PATCH|DELETE) · /, '')}</span>
    ) : null;
  return (
    <DropSelect
      key={reset}
      float
      value=""
      placeholder="예시 불러오기…"
      addClass="w-[280px] shrink-0"
      options={rows.map(({ i, p, c, need }) => ({
        value: String(i),
        lead: (
          <span className="flex flex-wrap items-center gap-1.5">
            {need && (
              <span className={cn('rounded px-1.5 py-0.5 text-2xs font-bold', need.required ? 'bg-red-90 text-red-20 ring-1 ring-red-30' : 'bg-[#fff7e6] text-[#8a5a00] ring-1 ring-[#f5c46b]')}>
                ⚠ {need.required ? '필요' : '권장'}
              </span>
            )}
            {group(p.group)}
            {c.method && <MethodPill method={c.method} />}
            <span className="text-sm font-semi text-gray-900">{p.title}</span>
          </span>
        ),
        label: c.fn,
        desc: [need ? `${need.by.join(' · ')} 이(가) 필요로 함 — ` : '', p.desc].join(''),
      }))}
      onChange={(v) => {
        onPick(Number(v));
        setReset((n) => n + 1);
      }}
    />
  );
}
