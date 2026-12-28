/**
 * API 테스트 페이지.
 * "API 연동" 에서 쌓은 API 의 생성 코드를 그대로 실행해 결과 · 오류 · 타입을 눈으로 확인한다.
 */
import { useMemo, useState } from 'react';
import { ApiGuideModal, buildApiGuide, checkGuideValue, isFileType, ruleTexts } from '@/entities/api';
import { ChipGroup, cn, CodeBlock, Field, IconButton, IconLabel, InBadge, Input, MethodPill, NextStepLink, Notice, PageToolbar, PrevStepLink, PrimaryButton, RowActions, Section, SelectBox, SplitPanes, StatusBadge, StepNav, StickyActions, TextArea, ToolButton } from '@/shared/ui';
import { DEFAULT_TEST_SERVER } from '@/shared/config/storage';
import { STACKED_QUERY, useMediaQuery } from '@/shared/lib/useMediaQuery';
import type { Level } from '@/shared/lib/generator';
import { apiItemKey } from '@/features/api-codegen';
import { hasGate } from '@/shared/api/gate';
import { SCENARIOS } from '@/features/api-test';
import { CATEGORY_LABEL, LEVELS } from '../model/constants';
import { statusTone } from '../lib/format';
import { initialTexts, rowsOf } from '../lib/values';
import { Card, Mini } from './parts/Display';
import { OriginBadge } from './parts/ErrorOrigin';
import { ResultView } from './ResultView';
import { UsagePanel } from './UsagePanel';
import { useApiTester } from '../model/useApiTester';
import { useDragReorder } from '@/shared/lib/useDragReorder';

export function ApiTestPage() {
  const { runSeq, applyRealResponse, saveState, saveTexts, unsaveTexts, moveApi, removeApi, resultTab, setResultTab, usageFlavor, setUsageFlavor, usageDelay, setUsageDelay, lastRun, prefixNotInUrl, clearPrefix, settings, stack, level, setLevel, setSelKey, mode, setMode, scenario, setScenario, baseUrl, setBaseUrl, headersText, setHeadersText, textsByApi, setTextsByApi, history, setHistory, shown, setShown, matrix, setMatrix, running, formErrors, showCode, setShowCode, all, files, cur, texts, setText, run, runAll, current, apiFile } = useApiTester();
  /** 쌓인 API 끌어서 순서 바꾸기 — 손잡이 ⠿ 를 마우스 · 터치로 (모바일은 ↑↓ 대신 이것) */
  const drag = useDragReorder(moveApi);
  /** 사용 가이드 팝업 */
  const [guideOpen, setGuideOpen] = useState(false);
  const guide = useMemo(() => buildApiGuide(cur.input, cur.spec), [cur.input, cur.spec]);
  // 본문 필드는 JSON 칸 안이라 여기서는 입력칸(경로 · 쿼리 · 본문 행 · 조건)만 점검한다
  const badInputs = [...guide.required, ...guide.optional]
    .filter((it) => it.where !== 'body' || cur.spec.bodyMode === 'rows')
    .filter((it) => checkGuideValue(it, texts[it.name]) !== null);

  const stacked = useMediaQuery(STACKED_QUERY);
  const stepApiKey = stack.length ? apiItemKey(cur.input) : null;
  const prevStep = <PrevStepLink current="api-test" apiKey={stepApiKey} />;
  /** 실행한 뒤에만 — 지금 고른 API 로 상태 · 폼. 넓은 화면은 실행 버튼 오른쪽, 좁은 화면은 결과 쪽 아래 */
  const nextStep = (history.length > 0 || matrix) && !running && <NextStepLink current="api-test" apiKey={stepApiKey} addClass={stacked ? 'grow md:w-auto' : undefined} />;

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* 툴바 — 스크롤해도 헤더 아래에 붙어 있다 */}
      <PageToolbar nav={<StepNav current="api-test" apiKey={stepApiKey} />} />
      {/* 설정 | 결과 — 좁은 화면(1100px 이하)은 한 쪽씩, 테스트 실행 하면 결과가 밀려 들어오며 맨 위로 */}
      <SplitPanes
        showRightKey={runSeq}
        rightFooter={nextStep && <>{prevStep}{nextStep}</>}
        leftLabel="설정"
        rightLabel={<>결과{history.length > 0 && <span className="ml-1.5 rounded-full bg-blue-800 px-1.5 text-2xs font-semi text-white">{history.length}</span>}</>}
        left={
          <>
            {/* 왼쪽: 설정 */}
            <div className="flex flex-col gap-3 min-w-0">
              <Section step={1} tone="blue" title="테스트할 API" desc={stack.length ? `"API 연동" 에서 쌓은 API ${stack.length}개` : '쌓인 API 가 없어 "API 연동" 의 현재 입력을 씁니다.'}>
                {stack.length > 0 && (
                  <p className="text-2xs text-gray-500">
                    {stack.length > 1 ? '⠿ 를 잡고 끌거나(모바일은 터치로 끌기) ↑ ↓ 로 순서를 바꾸고, ' : ''}✕ 로 목록에서 뺍니다 ("API 연동" 의 쌓인 목록 · 출력 순서도 같이 바뀝니다). 책 아이콘은 사용 가이드입니다.
                  </p>
                )}
                <Field label="실행할 생성 코드 레벨">
                  <ChipGroup options={LEVELS.map((l) => ({ value: l, label: `L${l}` }))} value={level} onChange={(l) => setLevel(l as Level)} />
                </Field>
                <ul className="flex flex-col gap-1.5 max-h-[18rem] md:max-h-[25rem] overflow-y-auto scrollbar-thin">
                  {all.map(({ input, spec }, i) => {
                    const k = apiItemKey(input);
                    const on = k === apiItemKey(cur.input);
                    const movable = stack.length > 1;
                    return (
                      <li
                        key={k}
                        {...drag.itemProps(i)}
                        className={cn('flex items-center gap-1 rounded-lg', drag.from === i && 'opacity-50', drag.over === i && drag.dragging && drag.from !== i && 'ring-2 ring-blue-800')}
                      >
                        {movable && (
                          <span {...drag.handleProps(i)} className={cn('flex h-8 w-6 shrink-0 select-none items-center justify-center rounded text-gray-400 hover:bg-grayBlue-100', drag.dragging ? 'cursor-grabbing' : 'cursor-grab')} title="끌어서 순서 바꾸기" aria-hidden>
                            ⠿
                          </span>
                        )}
                        <button
                          type="button"
                          title={`${spec.fnName}${input.description ? ` — ${input.description}` : ''}`}
                          onClick={() => setSelKey(k)}
                          className={cn('flex-1 min-w-0 flex items-center gap-1.5 md:gap-2 px-2.5 md:px-3 py-2 rounded-lg border text-left', on ? 'border-blue-800 bg-blue-50' : 'border-grayBlue-200 hover:bg-grayBlue-50')}
                        >
                          <MethodPill method={spec.method} addClass="shrink-0" />
                          {/* 함수명은 한 줄 — 넘치면 … (전체는 title) */}
                          <span className={cn('min-w-0 shrink truncate font-mono text-xs', on ? 'text-blue-800 font-semi' : 'text-gray-900')}>{spec.fnName}</span>
                          {/* 설명 · 훅 배지는 모바일(md 미만)에서 숨김 — 함수명 자리를 남긴다 */}
                          <span className="hidden md:inline min-w-0 flex-1 truncate text-2xs text-gray-500">{input.description}</span>
                          <StatusBadge tone={spec.isMutation ? 'amber' : 'teal'} size="sm" addClass="hidden md:inline-flex ml-auto shrink-0">
                            {spec.isMutation ? 'useMutation' : 'useQuery'}
                          </StatusBadge>
                        </button>
                        <RowActions
                          size="md"
                          name={spec.fnName}
                          first={i === 0}
                          last={i === all.length - 1}
                          onMove={movable ? (d) => moveApi(i, i + d) : undefined}
                          onRemove={stack.length > 0 ? () => removeApi(i) : undefined}
                          removeTitle="목록에서 빼기"
                          moveOnDesktop
                        >
                          <IconButton
                            icon="book"
                            size="md"
                            tone="outline"
                            label={`${spec.fnName} 사용 가이드`}
                            onClick={() => {
                              setSelKey(k);
                              setGuideOpen(true);
                            }}
                          />
                        </RowActions>
                      </li>
                    );
                  })}
                </ul>
              </Section>

              <Section
                step={2}
                tone="violet"
                title="요청 값"
                aside={
                  <ToolButton mode="tertiary" addClass="h-8 text-xs" onClick={() => setGuideOpen(true)}>
                    사용 가이드
                  </ToolButton>
                }
                desc={
                  <>
                    <span className="font-mono">{cur.spec.method} {cur.spec.rawPath}</span> — 선택 파라미터는 비워 두면 넘기지 않습니다.
                  </>
                }
              >
                {rowsOf(cur.spec).length === 0 && !cur.spec.enabledBy && cur.spec.bodyMode !== 'exampleFields' && cur.spec.bodyMode !== 'exampleWhole' && (
                  <p className="text-xs text-gray-500">넘길 값이 없는 API 입니다.</p>
                )}
                <div className="grid grid-cols-2 gap-3">
                  {rowsOf(cur.spec).map((r) => (
                    <Field
                      key={r.name}
                      label={`${r.name}${r.required ? ' *' : ''}`}
                      hint={
                        <>
                          <InBadge where={r.in} /> <span className="font-mono">{r.type}</span>
                          {r.type.endsWith('[]') ? ' · 쉼표로 구분' : ''}
                          {isFileType(r.type) ? ' · 파일 이름 (그 이름의 작은 시험용 파일을 보냄)' : ''}
                          {r.desc ? ` · ${r.desc}` : ''}
                          {[...ruleTexts(r.rules, r.type.endsWith('[]')), ...(r.enum?.length ? [`고르기: ${r.enum.join(' · ')}`] : [])].map((t) => ` · ${t}`).join('')}
                        </>
                      }
                    >
                      {r.type === 'boolean' ? (
                        <SelectBox
                          value={(texts[r.name] ?? '') as 'true' | 'false' | ''}
                          placeholder={r.required ? undefined : '(넘기지 않음)'}
                          options={[
                            { value: 'true', label: 'true' },
                            { value: 'false', label: 'false' },
                          ]}
                          onChange={(v) => setText(r.name, v)}
                        />
                      ) : (
                        <Input mono value={texts[r.name] ?? ''} placeholder={r.required ? '' : '(넘기지 않음)'} onChange={(e) => setText(r.name, e.target.value)} />
                      )}
                    </Field>
                  ))}
                  {cur.spec.enabledBy && (
                    <Field label={`${cur.spec.enabledBy} (enabled 조건)`} hint={cur.spec.enabledByType === 'boolean' ? 'false 면 화면에서는 요청하지 않는 조건' : '빈 값이면 화면에서는 요청하지 않는 조건'}>
                      {cur.spec.enabledByType === 'boolean' ? (
                        <SelectBox
                          value={texts[cur.spec.enabledBy] === 'true' ? 'true' : 'false'}
                          options={[
                            { value: 'true', label: 'true' },
                            { value: 'false', label: 'false' },
                          ]}
                          onChange={(v) => setText(cur.spec.enabledBy, v)}
                        />
                      ) : (
                        <Input mono value={texts[cur.spec.enabledBy] ?? ''} onChange={(e) => setText(cur.spec.enabledBy, e.target.value)} />
                      )}
                    </Field>
                  )}
                </div>
                {badInputs.length > 0 && (
                  <p className="text-2xs text-red-700">
                    규칙에 맞지 않는 값: {badInputs.map((it) => `${it.name} — ${checkGuideValue(it, texts[it.name])}`).join(' / ')}{' '}
                    <button type="button" className="underline" onClick={() => setGuideOpen(true)}>
                      사용 가이드에서 보기
                    </button>
                  </p>
                )}
                {(cur.spec.bodyMode === 'exampleFields' || cur.spec.bodyMode === 'exampleWhole') && (
                  <Field label="요청 본문 (JSON)" hint={`타입 ${cur.spec.bodyTypeName}`}>
                    <TextArea mono rows={8} value={texts.__body ?? ''} onChange={(e) => setText('__body', e.target.value)} />
                  </Field>
                )}
                {Object.keys(texts).length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <ToolButton addClass="h-8 text-xs" onClick={saveTexts} disabled={saveState === 'saved'}>
                      {saveState === 'saved' ? '저장됨 ✓' : '저장'}
                    </ToolButton>
                    <ToolButton addClass="h-8 text-xs" onClick={unsaveTexts} disabled={saveState === 'none'}>
                      저장 해제
                    </ToolButton>
                    <span className={cn('text-2xs', saveState === 'changed' ? 'text-[#8a5a00]' : 'text-gray-500')}>
                      {saveState === 'none'
                        ? '저장하면 새로 고쳐도 이 값으로 채워집니다 (userId 처럼 계속 쓰는 값).'
                        : saveState === 'saved'
                          ? '저장한 값입니다 — 다른 화면에 다녀와도 · 새로 고침해도 유지됩니다.'
                          : '저장한 뒤 바뀐 값이 있습니다 — "저장" 을 눌러야 유지됩니다.'}
                    </span>
                    <span className="flex-1" />
                    <button type="button" className="text-2xs text-gray-500 underline" onClick={() => setTextsByApi({ ...textsByApi, [apiItemKey(cur.input)]: initialTexts(cur.input, cur.spec) })}>
                      기본값으로
                    </button>
                  </div>
                )}
              </Section>

              <Section step={3} tone="teal" title="서버">
                {prefixNotInUrl && (
                  <Notice tone="warn">
                    <div className="flex flex-col gap-1.5">
                      <span>
                        프로젝트 설정의 prefix <code className="font-mono">{settings.stripPrefix}</code> 가 이 API 주소에 없어 요청 주소 앞에 붙습니다. 다른 프로젝트(Swagger 연결 등)에서 채워진 값이면 비우세요.
                      </span>
                      <ToolButton addClass="self-start" onClick={clearPrefix}>
                        prefix 비우기
                      </ToolButton>
                    </div>
                  </Notice>
                )}
                <ChipGroup
                  options={[
                    { value: 'mock', label: '목 서버 (응답 예시로 흉내)' },
                    { value: 'real', label: '실제 서버' },
                  ]}
                  value={mode}
                  onChange={setMode}
                />
                {mode === 'mock' ? (
                  <>
                    <Field label="응답 시나리오" hint={SCENARIOS.find((s) => s.id === scenario)?.desc}>
                      <ChipGroup options={SCENARIOS.map((s) => ({ value: s.id, label: s.label }))} value={scenario} onChange={setScenario} />
                    </Field>
                    {/* 고른 시나리오와 상관없이 목 서버로 전부 — 아래 고정 줄은 실행 · 다음 단계만 */}
                    <div className="flex flex-wrap items-center gap-2">
                      <ToolButton onClick={runAll} disabled={!!running} addClass="shrink-0">
                        {running === 'all' ? '실행 중…' : `시나리오 전체 (${SCENARIOS.length})`}
                      </ToolButton>
                      <span className="text-2xs text-gray-500">위 시나리오를 차례로 모두 실행해 표로 비교합니다</span>
                    </div>
                  </>
                ) : (
                  <>
                    <Field label="서버 주소 (origin)" hint={`요청 주소 = 서버 주소 + ${settings.stripPrefix || ''}/ + 경로`}>
                      <Input mono value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder={DEFAULT_TEST_SERVER} />
                    </Field>
                    <Field label="요청 헤더 (한 줄에 하나, 이름: 값)" hint="값이 빈 줄 · 토큰 없이 Bearer 만 있는 줄은 보내지 않습니다">
                      <TextArea mono rows={3} value={headersText} onChange={(e) => setHeadersText(e.target.value)} />
                    </Field>
                    <Notice
                      tone="warn"
                      items={[
                        hasGate()
                          ? '게이트를 거쳐 호출합니다. CORS 제약이 없고, 게이트가 보관한 로그인 쿠키가 함께 전송됩니다 (Swagger 연결 › 인증).'
                          : '브라우저에서 바로 호출하므로 서버가 CORS 를 허용해야 합니다. 막히면 "네트워크 오류" 로 보입니다. npm run gate (프레임 개발 중이면 npm run dev) 로 열면 게이트가 대신 호출합니다.',
                        '변경용(POST/PUT/PATCH/DELETE) API 는 실제 데이터가 바뀝니다. 테스트 서버에서만 실행하세요.',
                      ]}
                    />
                  </>
                )}
              </Section>

              <StickyActions notice={formErrors.length > 0 && <Notice tone="error" items={formErrors} />}>
                {prevStep}
                <PrimaryButton scale="lg" onClick={run} disabled={!!running}>
                  {running === 'run' ? '실행 중…' : <IconLabel icon="arrow">테스트 실행</IconLabel>}
                </PrimaryButton>
                {!stacked && nextStep}
              </StickyActions>
            </div>
          </>
        }
        right={
          <>
          {/* 오른쪽: 결과 */}
          <div className="flex flex-col gap-3 min-w-0">
            <div role="tablist" className="flex gap-1 border-b border-grayBlue-200">
              {(
                [
                  ['result', '실행 결과', '요청 · 응답 · 오류 · 타입 · 캐시'],
                  ['usage', '실사용 화면', lastRun ? '생성 훅으로 만든 화면을 그려 봄' : '테스트 실행 후'],
                ] as const
              ).map(([id, label, sub]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={resultTab === id}
                  onClick={() => setResultTab(id)}
                  className={cn('-mb-px px-4 py-2 border-b-2 text-left', resultTab === id ? 'border-blue-800 text-blue-800' : 'border-transparent text-gray-500 hover:text-gray-800')}
                >
                  <span className="block text-sm font-semi">{label}</span>
                  <span className="block text-3xs text-gray-400">{sub}</span>
                </button>
              ))}
            </div>

            {resultTab === 'usage' &&
              (lastRun ? (
                <UsagePanel
                  run={lastRun}
                  flavor={usageFlavor}
                  setFlavor={setUsageFlavor}
                  delayMs={usageDelay}
                  setDelayMs={setUsageDelay}
                  typeBad={(() => {
                    const r = history.find((x) => x.at === lastRun.at);
                    return !!r && r.scenario === 'real' && !!r.typeRows?.some((x) => x.status === 'missing' || x.status === 'type');
                  })()}
                />
              ) : (
                <div className="bg-white border border-dashed border-grayBlue-300 rounded-xl px-6 py-10 text-center">
                  <p className="text-md font-semi text-gray-800">왼쪽에서 "테스트 실행" 을 누르면 실사용 화면을 그립니다</p>
                  <p className="mt-2 text-xs text-gray-500 leading-relaxed">
                    생성된 훅을 쓰는 화면 컴포넌트(Tailwind · sharedUI)를 진짜 React Query 로 그려
                    <br />
                    로딩 · 오류 · 빈 화면 · 더 보기 · 저장 흐름과 그 코드를 보여 줍니다.
                  </p>
                </div>
              ))}

            {resultTab === 'result' && (
              <>
                {matrix && (
                  <Card title={`시나리오 전체 — ${cur.spec.method} ${cur.spec.fnName} · L${level}`} aside={running === 'all' && <span className="text-2xs text-gray-500">{matrix.length}/{SCENARIOS.length}</span>}>
                    <p className="text-2xs text-gray-500">같은 요청에 서버가 다르게 응답할 때 생성 코드가 어떻게 동작하는지 보여 줍니다. 행을 누르면 자세히 봅니다.</p>
                    {/* 모바일 — 오류 타입 칸을 숨기고 글자를 쪼개지 않는다 (넘치면 가로 스크롤) */}
                    <div className="overflow-x-auto scrollbar-thin">
                    <table className="plain-table w-full whitespace-nowrap text-xs">
                      <thead className="text-gray-500 text-2xs">
                        <tr className="text-left">
                          <th className="font-semi py-1">시나리오</th>
                          <th className="font-semi py-1">HTTP</th>
                          <th className="font-semi py-1">결과</th>
                          <th className="hidden md:table-cell font-semi py-1">오류 타입</th>
                          <th className="font-semi py-1 text-right">시간</th>
                        </tr>
                      </thead>
                      <tbody>
                        {matrix.map((r, i) => {
                          const st = r.exchanges[r.exchanges.length - 1]?.status;
                          const typeBad = r.typeRows?.some((x) => x.status === 'missing' || x.status === 'type');
                          const active = shown === -1 - i - 1;
                          return (
                            <tr
                              key={i}
                              onClick={() => setShown(-1 - i - 1)}
                              className={cn('border-t border-grayBlue-100 cursor-pointer hover:bg-grayBlue-50', active && 'bg-blue-50')}
                            >
                              <td className="py-1.5">{SCENARIOS.find((s) => s.id === r.scenario)?.label}</td>
                              <td className="py-1.5">{st !== undefined ? <StatusBadge tone={statusTone(st)} size="sm">{st}</StatusBadge> : <span className="text-gray-400">-</span>}</td>
                              <td className="py-1.5">
                                {r.ok ? (
                                  typeBad || r.warns.length ? (
                                    <span className="text-[#b26b00]">⚠ 성공 · 타입 다름{r.warns.length ? ' · 경고' : ''}</span>
                                  ) : (
                                    <span className="text-[#1d7a46]">✓ 성공</span>
                                  )
                                ) : (
                                  <span className="flex items-center gap-1.5">
                                    <span className="text-red-700">✕ {r.error ? CATEGORY_LABEL[r.error.category] : '오류'}</span>
                                    {r.error?.source && <OriginBadge origin={r.error.source.origin} size="sm" />}
                                  </span>
                                )}
                              </td>
                              <td className="hidden md:table-cell py-1.5 font-mono text-2xs text-gray-700">{r.error?.name ?? '-'}</td>
                              <td className="py-1.5 text-right text-2xs text-gray-500">{r.ms}ms</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    </div>
                  </Card>
                )}

                {(() => {
                  const r = shown <= -2 && matrix ? matrix[-shown - 2] : current;
                  if (!r)
                    return (
                      <div className="bg-white border border-dashed border-grayBlue-300 rounded-xl px-6 py-10 text-center">
                        <p className="text-md font-semi text-gray-800">왼쪽에서 값을 넣고 테스트를 실행하세요</p>
                        <p className="mt-2 text-xs text-gray-500 leading-relaxed">
                          "API 연동" 에서 만든 코드를 그대로 실행합니다.
                          <br />
                          요청 · 응답 · 반환값 · 오류 타입 · 응답 타입 검사 · queryKey · 캐시 무효화를 보여 줍니다.
                        </p>
                      </div>
                    );
                  return <ResultView r={r} spec={cur.spec} onApply={applyRealResponse} />;
                })()}

                {history.length > 0 && (
                  <Card title="실행 기록" aside={<button type="button" className="text-2xs text-gray-500 underline" onClick={() => { setHistory([]); setMatrix(null); }}>지우기</button>}>
                    <ul className="flex flex-col gap-1">
                      {history.map((r, i) => (
                        <li key={r.at + i}>
                          <button
                            type="button"
                            onClick={() => setShown(i)}
                            className={cn('w-full flex flex-wrap items-center gap-x-2 gap-y-0.5 px-2 py-1 rounded text-left text-2xs whitespace-nowrap hover:bg-grayBlue-50', shown === i && 'bg-blue-50')}
                          >
                            <span className={r.ok ? 'text-[#1d7a46]' : 'text-red-700'}>{r.ok ? '✓' : '✕'}</span>
                            <span className="font-mono text-gray-900">{r.api}</span>
                            <span className="text-gray-500">L{r.level} · {r.scenario === 'real' ? '실제 서버' : SCENARIOS.find((s) => s.id === r.scenario)?.label}</span>
                            <span className="flex-1" />
                            {r.error?.source && <OriginBadge origin={r.error.source.origin} size="sm" />}
                            <span className="font-mono text-gray-500">{r.error?.name ?? `HTTP ${r.exchanges[r.exchanges.length - 1]?.status ?? '-'}`}</span>
                            <span className="hidden md:inline text-gray-400">{new Date(r.at).toLocaleTimeString()}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </Card>
                )}

                {apiFile && (
                  <Card title="실행한 생성 코드" aside={<button type="button" className="text-2xs text-gray-500 underline" onClick={() => setShowCode(!showCode)}>{showCode ? '접기' : `펼치기 (${files.length}개 파일)`}</button>}>
                    {showCode ? (
                      files.map((f) => (
                        <Mini key={f.path} label={f.path}>
                          <CodeBlock code={f.code} />
                        </Mini>
                      ))
                    ) : (
                      <p className="text-2xs text-gray-500">"API 연동" 의 L{level} 출력과 같은 코드입니다 ({files.map((f) => f.path).join(', ')}).</p>
                    )}
                  </Card>
                )}
              </>
            )}
          </div>
          </>
        }
      />
      <ApiGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        input={cur.input}
        spec={cur.spec}
        context="api-test"
        current={texts}
        onFill={(fill) => setTextsByApi({ ...textsByApi, [apiItemKey(cur.input)]: { ...texts, ...fill } })}
      />
    </div>
  );
}
