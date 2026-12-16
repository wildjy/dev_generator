import Tab from '@/shared/ui/sharedUI/Tab/Tab';
import { useMemo, useState } from 'react';
import { InfoBox } from '@/shared/ui/sharedUI/Info/InfoBox';
import { ToastPopup } from '@/shared/ui/sharedUI/ToastPopup/ToastPopup';
import { ChipGroup, cn, CodeBlock, InfoText, Notice, StatusBadge, ToolButton } from '@/shared/ui';
import { copyText, downloadText } from '@/shared/lib/io';
import { type Level, LEVELS } from '@/shared/lib/generator';
import type { OutputPanelProps } from '../model/types';
import { StackBar } from './StackBar';
import { FileTree } from './FileTree';

/** 생성 결과 패널 — 레벨 탭 · 파일 탭 · 코드 · 복사 / 내려받기 · 쌓인 목록 */
const API_GUIDE = ['① API 주소를 붙여넣고 "URL 분석"', '② 메서드 · 용도(조회/변경) 선택', '③ 파라미터 확인, queryKey 방식 선택', '④ 응답 Example Value 붙여넣기', '⑤ 출력 ▶ 후 L1~L5 를 바꿔 보며 복사'];

export function OutputPanel({ result, level, onLevel, levels, variantGroups = [], variants = {}, onVariant, emptyGuide = API_GUIDE, stale, onGenerate, stack, focusResult, filesAside, preview }: OutputPanelProps) {
  const [view, setView] = useState<'code' | 'preview'>('code');
  const showPreview = !!preview && view === 'preview';
  /** 고른 파일 경로 (null = 전체 합본) */
  const [picked, setPicked] = useState<string | null>(null);
  /** API 를 골랐을 때 — single: 이 API 코드만 / merged: 이 API 가 들어 있는 합친 파일 */
  const [apiView, setApiView] = useState<'single' | 'merged'>('single');
  const [toast, setToast] = useState('');
  const [toastOn, setToastOn] = useState(false);

  const focusKey = stack?.focusKey ?? null;
  const focusLabel = focusKey ? stack?.items.find((it) => it.key === focusKey)?.label : undefined;
  const single = !!focusKey && apiView === 'single' && !!focusResult;
  const files = useMemo(() => {
    const all = result?.files ?? [];
    if (!focusKey) return all;
    if (single) return focusResult!.files;
    return all.filter((f) => !f.items || f.items.includes(focusKey));
  }, [result, focusKey, single, focusResult]);
  /** 두 보기 비교용 숫자 — 이 API 만 생성한 파일 / 이 API 가 들어 있는 합친 파일과 그 안의 다른 API 수 */
  const compare = useMemo(() => {
    if (!focusKey) return null;
    const merged = (result?.files ?? []).filter((f) => !f.items || f.items.includes(focusKey));
    const others = new Set(merged.flatMap((f) => f.items ?? []).filter((k) => k !== focusKey));
    const lines = (fs: { code: string }[]) => fs.reduce((n, f) => n + f.code.split('\n').length, 0);
    return { singleFiles: focusResult?.files.length ?? 0, singleLines: lines(focusResult?.files ?? []), mergedFiles: merged.length, mergedLines: lines(merged), others: others.size };
  }, [result, focusKey, focusResult]);
  const warnings = single ? focusResult!.warnings : (result?.warnings ?? []);
  const itemLabels = useMemo(() => (stack && !single ? Object.fromEntries(stack.items.map((it) => [it.key, it.label])) : undefined), [stack, single]);
  const current = picked ? files.find((f) => f.path === picked) : undefined;
  const combined = files.map((f) => `// ════════ ${f.path} ════════\n${f.code}`).join('\n');
  const code = current ? current.code : combined;
  const lineCount = code ? code.split('\n').length : 0;

  const notify = (msg: string) => {
    setToast(msg);
    setToastOn(true);
  };
  const copy = async () =>
    notify((await copyText(code)) ? `${current ? current.label : '전체 합본'} 을(를) 클립보드에 복사했습니다.` : '복사 실패 — 코드를 직접 선택해서 복사하세요.');
  const save = () => {
    if (current) downloadText(current.path.split('/').pop()!, current.code);
    else files.forEach((f) => downloadText(f.path.replace(/\//g, '__'), f.code));
    notify(current ? `${current.path.split('/').pop()} 저장` : `${files.length}개 파일 저장`);
  };

  return (
    <div className="bg-white border border-grayBlue-200 rounded-xl px-4 py-4 md:px-5 flex flex-col gap-3">
      {/* 레벨 선택 — sharedUI Tab (type2 세그먼트) */}
      <Tab initTab={level - 1} modeType="type2">
        <Tab.List addClass="w-full">
          {LEVELS.map((l) => (
            <Tab.Button key={l} addClass="flex-1 flex-col gap-0 py-1 h-auto md:h-auto" returnIndex={(i) => onLevel((i + 1) as Level)}>
              <b className="text-xs md:text-sm">L{l}</b>
              <span className="text-3xs md:text-2xs opacity-80">{levels[l].title}</span>
            </Tab.Button>
          ))}
        </Tab.List>
      </Tab>
      <Notice>
        <b>Level {level} · {levels[level].title}</b> — {levels[level].summary}
      </Notice>

      {/* 출력 방식 탭 — 레벨과 따로 고른다 */}
      {variantGroups.map((g) =>
        !g.levels || g.levels.includes(level) ? (
          <div key={g.key} className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="w-16 shrink-0 text-2xs text-gray-500">{g.label}</span>
            <ChipGroup options={g.options} value={variants[g.key] ?? g.options[0].value} onChange={(v) => onVariant?.(g.key, v)} />
          </div>
        ) : g.hiddenNote ? (
          <p key={g.key} className="text-2xs text-gray-500">
            {g.label}: {g.hiddenNote}
          </p>
        ) : null,
      )}

      {stack && <StackBar stack={stack} />}

      {!result ? (
        <InfoBox addClass="mt-0 sm:mt-0 md:mt-0 px-6 md:bg-grayBlue-50 border border-dashed border-grayBlue-300 text-left">
          <p className="mb-3 text-center text-md font-semi text-gray-800">왼쪽에서 입력한 뒤 출력 버튼을 누르세요</p>
          <InfoText
            icon="number"
            addClass="max-w-[440px] mx-auto"
            texts={emptyGuide.map((text) => ({ text }))}
          />
          <p className="mt-4 text-center text-2xs text-gray-400">상단 "예시 불러오기"로 메서드 · 용도별 샘플 입력을 채워볼 수 있습니다.</p>
        </InfoBox>
      ) : (
        <>
          {stale && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-blue-50 text-2xs md:text-xs text-blue-1000">
              <span>{stack ? `입력이 바뀌었습니다. 출력하면 목록의 "${stack.currentLabel}" 이(가) 갱신됩니다.` : '입력이 바뀌었습니다. 아래 코드는 이전 입력 기준입니다.'}</span>
              <ToolButton mode="tertiary" onClick={onGenerate}>
                다시 출력
              </ToolButton>
            </div>
          )}
          {warnings.length > 0 && <Notice tone="warn" items={warnings} />}

          {preview && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="w-16 shrink-0 text-2xs text-gray-500">보기</span>
              <ChipGroup
                options={[
                  { value: 'code' as const, label: '코드' },
                  { value: 'preview' as const, label: '미리 보기 (실제로 그려 보기)' },
                ]}
                value={view}
                onChange={setView}
              />
            </div>
          )}

          {showPreview ? (
            preview
          ) : (
          <>
          {/* API 를 골랐을 때 — 이 API 코드만 / 합친 파일 */}
          {focusKey && (
            <div className="flex flex-col gap-1.5 rounded-lg bg-blue-50 px-3 py-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className="text-xs text-gray-800">
                  <b className="font-mono text-blue-800">{focusLabel}</b> 의 파일
                </span>
                <span className="text-2xs text-gray-600">아래에서 보기를 고르세요 — 파일 트리 · 코드가 그 보기로 바뀝니다</span>
              </div>
              {/* 두 보기 비교 — 고른 쪽을 강조, 어떤 때 쓰는지 · 무엇이 들어 있는지 */}
              {compare && (
                <div className="grid gap-2 md:grid-cols-2">
                  {([
                    {
                      id: 'single' as const,
                      title: '이 API 코드만',
                      count: `파일 ${compare.singleFiles}개 · ${compare.singleLines}줄`,
                      what: '쌓인 목록과 상관없이 이 API 하나만 넣고 만든 코드 — 이 API 의 타입 · 요청 함수 · 훅만 들어 있습니다.',
                      when: '프로젝트에 이미 그 파일(예: product.api.ts)이 있어 이 API 부분만 추가할 때. 필요한 블록을 골라 기존 파일 안에 붙여 넣습니다.',
                      note: '파일 전체를 바꾸면 기존에 있던 다른 API 코드가 사라지니 블록만 옮기세요.',
                    },
                    {
                      id: 'merged' as const,
                      title: '합친 파일',
                      count: `파일 ${compare.mergedFiles}개 · ${compare.mergedLines}줄 · 다른 API ${compare.others}개 함께`,
                      what: '쌓인 API 를 도메인별로 합친 결과에서, 이 API 가 들어 있는 파일만 — 같은 도메인의 다른 API 코드도 함께 들어 있습니다.',
                      when: '아직 그 파일이 없거나, 쌓인 API 로 파일을 통째로 만들 때(새로 만들기 · 덮어쓰기). 파일 단위로 복사 · 저장합니다.',
                      note: '같은 타입은 한 번만 선언되고, 이름이 겹치면 뒤의 API 쪽이 …2 로 바뀌어 "이 API 코드만" 과 이름이 다를 수 있습니다.',
                    },
                  ]).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={apiView === c.id}
                      onClick={() => setApiView(c.id)}
                      className={cn('flex flex-col gap-1 rounded-md border px-2.5 py-2 text-left text-2xs leading-relaxed', apiView === c.id ? 'border-blue-800 bg-white ring-1 ring-blue-800' : 'border-grayBlue-200 bg-white/60 opacity-80 hover:opacity-100')}
                    >
                      <span className="flex flex-wrap items-baseline gap-x-2">
                        <b className={cn('text-xs', apiView === c.id ? 'text-blue-800' : 'text-gray-800')}>{c.title}</b>
                        <span className="text-gray-500">{c.count}</span>
                      </span>
                      <span className="text-gray-700">{c.what}</span>
                      <span className="text-gray-700">
                        <b className="font-semi">언제</b> {c.when}
                      </span>
                      <span className="text-gray-500">※ {c.note}</span>
                    </button>
                  ))}
                </div>
              )}
              <span className="text-2xs text-gray-600">
                쌓인 API 전체의 파일은 위 <b>전체</b> 칩 — 프로젝트를 처음 만들 때는 전체를 파일별로 저장하는 것이 가장 간단합니다.
              </span>
            </div>
          )}
          {/* 생성 파일 — 폴더 트리 */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semi text-gray-700">생성 파일 · 넣을 경로</span>
            <div className="flex gap-2">
              <ToolButton mode="tertiary" onClick={copy}>
                복사
              </ToolButton>
              <ToolButton onClick={save}>{current ? '파일 저장' : '모두 저장'}</ToolButton>
            </div>
          </div>
          {filesAside}
          <FileTree files={files} selected={current ? current.path : null} onSelect={setPicked} itemLabels={itemLabels} />
          <div className="flex items-center justify-between text-2xs text-gray-500">
            <span>
              {current ? (
                <>
                  넣을 경로 <code className="px-1.5 py-0.5 rounded bg-grayBlue-100 text-gray-800 break-all">{current.path}</code>{' '}
                  <button type="button" className="underline hover:text-blue-800" onClick={async () => notify((await copyText(current.path)) ? `경로 ${current.path} 를 복사했습니다.` : '복사 실패')}>
                    경로 복사
                  </button>
                </>
              ) : (
                <>파일 {files.length}개 합본</>
              )}
            </span>
            <span className="flex items-center gap-1">
              <StatusBadge tone="blue" size="sm" bold>
                L{level}
              </StatusBadge>
              {warnings.length > 0 && (
                <StatusBadge tone="amber" size="sm">
                  경고 {warnings.length}
                </StatusBadge>
              )}
              <StatusBadge tone="gray" size="sm">
                {lineCount}줄
              </StatusBadge>
            </span>
          </div>
          <CodeBlock code={code} />
          </>
          )}
        </>
      )}
      <ToastPopup child isActive={toastOn} setToast={setToastOn} addClass="fixed bottom-6 z-[120] text-sm md:text-sm lg:text-sm">
        {toast}
      </ToastPopup>
    </div>
  );
}
