import { useState } from 'react';
import { cn } from '@/shared/ui/sharedUI/common/cn';
import { InfoBox } from '@/shared/ui/sharedUI/Info/InfoBox';
import Tab from '@/shared/ui/sharedUI/Tab/Tab';
import { ToastPopup } from '@/shared/ui/sharedUI/ToastPopup/ToastPopup';
import { CodeBlock, InfoText, Notice, StatusBadge, ToolButton } from '@/shared/ui';
import { copyText, downloadText } from '@/shared/lib/io';
import { type GenerateResult, type Level, type LevelInfo, LEVELS } from '@/shared/lib/generator';

export interface StackProps {
  items: { key: string; label: string }[];
  /** 현재 입력과 같은 항목의 위치 (-1 이면 목록에 없음) */
  currentIndex: number;
  currentLabel: string;
  onLoad: (i: number) => void;
  onRemove: (i: number) => void;
  onClear: () => void;
}

/** 쌓인 목록 — 출력할 때마다 추가/갱신, 같은 도메인은 한 파일로 합쳐진다 */
function StackBar({ stack }: { stack: StackProps }) {
  const { items, currentIndex } = stack;
  return (
    <div className="flex flex-col gap-2 px-3 py-2.5 rounded-lg border border-grayBlue-200 bg-grayBlue-50">
      <div className="flex items-center justify-between gap-2">
        <span className="text-2xs text-gray-600">
          <b className="text-gray-900">쌓인 API {items.length}개</b> · 같은 도메인은 한 파일로 합쳐지고 queryKey · 타입이 함께 늘어납니다
        </span>
        {items.length > 0 && (
          <span className="shrink-0 flex items-center gap-3">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('dev-generator:navigate', { detail: 'api-test' }))}
              className="text-2xs font-semi text-blue-800 underline"
            >
              실행 테스트 ▶
            </button>
            <button type="button" onClick={stack.onClear} className="text-2xs text-gray-500 underline hover:text-red-700">
              모두 비우기
            </button>
          </span>
        )}
      </div>
      {items.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {items.map((it, i) => (
            <li
              key={it.key}
              className={cn(
                'flex items-center rounded-md border bg-white text-2xs font-mono',
                i === currentIndex ? 'border-blue-800 text-blue-800' : 'border-grayBlue-200 text-gray-700',
              )}
            >
              <button type="button" title={`${it.key} — 입력창에 불러오기`} onClick={() => stack.onLoad(i)} className="pl-2 pr-1 py-1 hover:underline">
                {it.label}
              </button>
              <button type="button" title="목록에서 빼기" aria-label={`${it.label} 빼기`} onClick={() => stack.onRemove(i)} className="px-1.5 py-1 text-gray-400 hover:text-red-700">
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      {currentIndex < 0 && items.length > 0 && (
        <span className="text-3xs md:text-2xs text-gray-500">현재 입력({stack.currentLabel})은 목록에 없습니다. 출력하면 목록에 추가됩니다.</span>
      )}
    </div>
  );
}

interface Props {
  result: GenerateResult | null;
  level: Level;
  onLevel: (l: Level) => void;
  levels: Record<Level, LevelInfo>;
  stale: boolean;
  onGenerate: () => void;
  /** 쌓기 지원 생성기일 때 */
  stack?: StackProps;
}

export function OutputPanel({ result, level, onLevel, levels, stale, onGenerate, stack }: Props) {
  /** 0 = 전체 합본, 1.. = files[i-1] */
  const [tabIdx, setTabIdx] = useState(0);
  const [toast, setToast] = useState('');
  const [toastOn, setToastOn] = useState(false);

  const files = result?.files ?? [];
  const idx = tabIdx > files.length ? 0 : tabIdx;
  const current = idx > 0 ? files[idx - 1] : undefined;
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

      {stack && <StackBar stack={stack} />}

      {!result ? (
        <InfoBox addClass="mt-0 sm:mt-0 md:mt-0 px-6 md:bg-grayBlue-50 border border-dashed border-grayBlue-300 text-left">
          <p className="mb-3 text-center text-md font-semi text-gray-800">왼쪽에서 입력한 뒤 출력 버튼을 누르세요</p>
          <InfoText
            icon="number"
            addClass="max-w-[440px] mx-auto"
            texts={[
              { text: '① API 주소를 붙여넣고 "URL 분석"' },
              { text: '② 메서드 · 용도(조회/변경) 선택' },
              { text: '③ 파라미터 확인, queryKey 방식 선택' },
              { text: '④ 응답 Example Value 붙여넣기' },
              { text: '⑤ 출력 ▶ 후 L1~L5 를 바꿔 보며 복사' },
            ]}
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
          {result.warnings.length > 0 && <Notice tone="warn" items={result.warnings} />}

          {/* 파일 탭 — sharedUI Tab (type4 밑줄) */}
          <div className="flex flex-wrap items-end justify-between gap-2">
            <Tab initTab={idx} modeType="type4" addClass="min-w-0 max-w-full overflow-x-auto">
              <Tab.List>
                <Tab.Button addClass="px-3 py-2 whitespace-nowrap text-sm sm:text-sm md:text-sm lg:text-sm xl:text-sm" returnIndex={setTabIdx}>
                  전체 합본
                </Tab.Button>
                {files.map((f) => (
                  <Tab.Button key={f.path} addClass="px-3 py-2 whitespace-nowrap text-sm sm:text-sm md:text-sm lg:text-sm xl:text-sm font-mono" returnIndex={setTabIdx}>
                    {f.label}
                  </Tab.Button>
                ))}
              </Tab.List>
            </Tab>
            <div className="flex gap-2 pb-1">
              <ToolButton mode="tertiary" onClick={copy}>
                복사
              </ToolButton>
              <ToolButton onClick={save}>{current ? '파일 저장' : '모두 저장'}</ToolButton>
            </div>
          </div>
          <div className="flex items-center justify-between text-2xs text-gray-500">
            <span>
              {current ? (
                <>
                  추천 경로 <code className="px-1.5 py-0.5 rounded bg-grayBlue-100 text-gray-800">{current.path}</code>
                </>
              ) : (
                <>파일 {files.length}개 합본</>
              )}
            </span>
            <span className="flex items-center gap-1">
              <StatusBadge tone="blue" size="sm" bold>
                L{level}
              </StatusBadge>
              {result.warnings.length > 0 && (
                <StatusBadge tone="amber" size="sm">
                  경고 {result.warnings.length}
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
      <ToastPopup child isActive={toastOn} setToast={setToastOn} addClass="fixed bottom-6 z-[120] text-sm md:text-sm lg:text-sm">
        {toast}
      </ToastPopup>
    </div>
  );
}
