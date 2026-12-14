import { useCallback, useState } from 'react';
import { CodeBlock } from './CodeBlock';
import { copyText, downloadText } from './io';
import type { GenerateResult, Level, LevelInfo } from './types';
import { LEVELS } from './types';
import { Badge, Notice, StepList, Tabs, Toast, ToolButton } from './ui';

interface Props {
  result: GenerateResult | null;
  level: Level;
  onLevel: (l: Level) => void;
  levels: Record<Level, LevelInfo>;
  stale: boolean;
  onGenerate: () => void;
}

export function OutputPanel({ result, level, onLevel, levels, stale, onGenerate }: Props) {
  /** 0 = 전체 합본, 1.. = files[i-1] */
  const [tabIdx, setTabIdx] = useState(0);
  const [toast, setToast] = useState('');
  const clearToast = useCallback(() => setToast(''), []);

  const files = result?.files ?? [];
  const idx = tabIdx > files.length ? 0 : tabIdx;
  const current = idx > 0 ? files[idx - 1] : undefined;
  const combined = files.map((f) => `// ════════ ${f.path} ════════\n${f.code}`).join('\n');
  const code = current ? current.code : combined;
  const lineCount = code ? code.split('\n').length : 0;

  const notify = (msg: string) => {
    setToast('');
    setTimeout(() => setToast(msg));
  };
  const copy = async () =>
    notify((await copyText(code)) ? `${current ? current.label : '전체 합본'} 을(를) 클립보드에 복사했습니다.` : '복사 실패 — 코드를 직접 선택해서 복사하세요.');
  const save = () => {
    if (current) downloadText(current.path.split('/').pop()!, current.code);
    else files.forEach((f) => downloadText(f.path.replace(/\//g, '__'), f.code));
    notify(current ? `${current.path.split('/').pop()} 저장` : `${files.length}개 파일 저장`);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl px-4 py-4 md:px-5 flex flex-col gap-3">
      {/* 레벨 선택 */}
      <Tabs
        variant="segment"
        value={level}
        onChange={onLevel}
        items={LEVELS.map((l) => ({
          value: l,
          label: (
            <span className="flex flex-col items-center gap-0.5">
              <b className="text-sm md:text-md">L{l}</b>
              <span className="text-3xs md:text-2xs opacity-80">{levels[l].title}</span>
            </span>
          ),
        }))}
      />
      <Notice>
        <b>Level {level} · {levels[level].title}</b> — {levels[level].summary}
      </Notice>

      {!result ? (
        <div className="px-6 py-8 rounded-xl bg-slate-50 border border-dashed border-slate-300">
          <p className="mb-4 text-center text-md font-semi text-gray-800">왼쪽에서 입력한 뒤 출력 버튼을 누르세요</p>
          <StepList
            addClass="max-w-[440px] mx-auto"
            items={[
              'API 주소를 붙여넣고 "URL 분석"',
              '메서드 · 용도(조회/변경) 선택',
              '파라미터 확인, queryKey 방식 선택',
              '응답 Example Value 붙여넣기',
              '출력 ▶ 후 L1~L5 를 바꿔 보며 복사',
            ]}
          />
          <p className="mt-5 text-center text-2xs text-gray-400">상단 "예시 불러오기"로 메서드 · 용도별 샘플 입력을 채워볼 수 있습니다.</p>
        </div>
      ) : (
        <>
          {stale && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-blue-50 text-2xs md:text-xs text-blue-900">
              <span>입력이 바뀌었습니다. 아래 코드는 이전 입력 기준입니다.</span>
              <ToolButton mode="tertiary" onClick={onGenerate}>
                다시 출력
              </ToolButton>
            </div>
          )}
          {result.warnings.length > 0 && <Notice tone="warn" items={result.warnings} />}

          {/* 파일 탭 */}
          <div className="flex flex-wrap items-end justify-between gap-2">
            <Tabs
              value={idx}
              onChange={setTabIdx}
              addClass="min-w-0 border-b-0"
              items={[{ value: 0, label: '전체 합본' }, ...files.map((f, i) => ({ value: i + 1, label: f.label, addClass: 'font-mono' }))]}
            />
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
                  추천 경로 <code className="px-1.5 py-0.5 rounded bg-slate-100 text-gray-800">{current.path}</code>
                </>
              ) : (
                <>파일 {files.length}개 합본</>
              )}
            </span>
            <span className="flex items-center gap-1">
              <Badge tone="blue" bold>
                L{level}
              </Badge>
              {result.warnings.length > 0 && (
                <Badge tone="amber">
                  경고 {result.warnings.length}
                </Badge>
              )}
              <Badge tone="gray">
                {lineCount}줄
              </Badge>
            </span>
          </div>
          <CodeBlock code={code} />
        </>
      )}
      <Toast message={toast} onClose={clearToast} />
    </div>
  );
}
