import { useState } from 'react';
import type { ApiInput } from '@/entities/api';
import { ApiSelect, type ApiSelectMark, cn, Input, Notice, ToolButton } from '@/shared/ui';
import { useSwaggerSource } from '../model/useSwaggerSource';

/**
 * Swagger API 드롭다운 — Swagger 연결 화면에서 "API 연동" 으로 넘어온 뒤, 같은 문서의 다른 API 를
 * 화면 이동 없이 골라 "연동" 버튼으로 입력창에 불러온다 (고르기만 해서는 입력이 바뀌지 않음). 불러온 API 는 "출력 ▶" 으로 쌓기 목록에 추가 · 갱신한다.
 * 출처(STORAGE_KEY.swagger.source)나 받아 둔 문서가 없으면 그리지 않는다.
 */
export function SwaggerApiPicker({ value, onChange }: { value: ApiInput; onChange: (next: ApiInput) => void }) {
  const { needOf, source, doc, q, setQ, filtered, stackedFrom, currentKey, select, notes } = useSwaggerSource(value, onChange);
  /** 드롭다운에서 고른 API — "연동" 을 눌러야 입력창에 반영된다 (비면 지금 입력의 API) */
  const [picked, setPicked] = useState('');
  if (!source || !doc) return null;

  const shownKey = picked || currentKey;
  const apply = () => {
    if (!picked) return;
    select(picked);
    setPicked('');
  };

  // 검색으로 걸러져도 고른 API 는 드롭다운에 남긴다
  const shown = shownKey && !filtered.some((o) => o.key === shownKey) ? [...doc.ops.filter((o) => o.key === shownKey), ...filtered] : filtered;
  // 쌓인 API 가 필요로 하는 API 는 ⚠ 표시로 맨 위에 (필수 먼저)
  const rank = (k: string) => (needOf.get(k) === true ? 0 : needOf.has(k) ? 1 : 2);
  const options = [...shown].sort((a, b) => rank(a.key) - rank(b.key)).map((o) => ({
    value: o.key,
    method: o.method,
    path: o.path,
    marks: [
      needOf.has(o.key) && (needOf.get(o.key) ? { text: '⚠ 필요', tone: 'required' } : { text: '⚠ 권장', tone: 'recommend' }),
      stackedFrom.has(o.key) && { text: '✓ 쌓임', tone: 'ok' },
      o.deprecated && { text: 'deprecated', tone: 'muted' },
    ].filter(Boolean) as ApiSelectMark[],
  }));
  /** 고른 API 설명 — 드롭다운에는 주소만, 설명은 아래에 */
  const shownOp = shownKey ? doc.ops.find((o) => o.key === shownKey) : undefined;

  return (
    <div className="flex flex-col gap-2 px-3 py-2.5 rounded-lg border border-grayBlue-200 bg-grayBlue-50">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="text-2xs font-semi text-gray-700">Swagger API 에서 고르기</span>
        <span className="text-2xs text-gray-500 truncate">
          {doc.title || source.specUrl || '파일로 불러온 문서'} · API {doc.ops.length}개 · ✓ 표시는 쌓인 API{needOf.size > 0 && ` · ⚠ 는 쌓인 API 가 필요로 하는 API ${needOf.size}개 (맨 위)`}
        </span>
      </div>
      <div className="grid md:grid-cols-[180px_minmax(0,1fr)_auto] items-start gap-2">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="검색 (경로 · 설명 · 태그)" aria-label="Swagger API 검색" />
        <ApiSelect
          value={shownKey}
          placeholder={filtered.length ? `API 선택… (${filtered.length}개)` : '검색 결과가 없습니다'}
          options={options}
          onChange={(k) => setPicked(k === currentKey ? '' : k)}
        />
        <ToolButton mode="primary" addClass={cn('h-10 px-4 whitespace-nowrap', !picked && 'bg-grayBlue-200 border-grayBlue-200 text-gray-500 cursor-default')} onClick={apply} disabled={!picked} title={picked ? '고른 API 를 입력창에 불러옵니다' : '드롭다운에서 다른 API 를 고르세요'}>
          연동
        </ToolButton>
      </div>
      {shownOp?.summary && <span className="text-2xs text-gray-500 break-words">{shownOp.summary}</span>}
      {picked && <span className="text-2xs text-gray-500">"연동" 을 누르면 지금 입력창의 내용이 고른 API 로 바뀝니다{stackedFrom.has(picked) ? ' (쌓인 값을 불러옴)' : ''}.</span>}
      {notes.length > 0 && <Notice tone="warn" items={notes.slice(0, 6)} />}
    </div>
  );
}
