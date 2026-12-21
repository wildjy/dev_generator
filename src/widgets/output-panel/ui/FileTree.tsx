import { type ReactNode, useState } from 'react';
import { cn } from '@/shared/ui';
import type { OutputFile } from '@/shared/lib/generator';
import { buildPathTree, compactPathTree, type PathFolder } from '@/shared/lib/pathTree';

type Folder = PathFolder<OutputFile>;

const lines = (code: string) => code.split('\n').length;

/**
 * 생성 파일 폴더 트리 — 맨 위 "전체 합본", 폴더별로 파일(줄 수 · 들어 있는 API).
 * selected: 고른 파일 경로 (null = 전체 합본)
 */
export function FileTree({
  files,
  selected,
  onSelect,
  itemLabels,
}: {
  files: OutputFile[];
  selected: string | null;
  onSelect: (path: string | null) => void;
  /** 쌓기 항목 키 → 보일 이름 (파일마다 들어 있는 API 표시) */
  itemLabels?: Record<string, string>;
}) {
  const root = compactPathTree(buildPathTree(files, (f) => f.path));
  /** 트리 접기 — "파일 N개" 를 누르면 접고 편다 (고른 파일은 접혀도 한 줄로 보인다) */
  const [folded, setFolded] = useState(false);
  const pickedFile = selected ? files.find((f) => f.path === selected) : undefined;
  const row = 'w-full flex items-center gap-2 rounded-md px-2 py-1 text-left text-xs';

  const fileRow = (f: OutputFile, depth: number, full = false) => {
    const on = selected === f.path;
    const apis = itemLabels && f.items ? f.items.map((k) => itemLabels[k] ?? k) : [];
    return (
      <li key={f.path}>
        <button
          type="button"
          aria-pressed={on}
          title={f.path}
          onClick={() => onSelect(f.path)}
          className={cn(row, on ? 'bg-blue-50 text-blue-800 ring-1 ring-blue-800' : 'text-gray-800 hover:bg-grayBlue-50')}
          style={{ paddingLeft: `${0.5 + depth * 1}rem` }}
        >
          <span className={cn('font-mono shrink-0', on && 'font-semi')}>{full ? f.path : f.path.split('/').pop()}</span>
          <span className="text-2xs text-gray-500 shrink-0">{lines(f.code)}줄</span>
          {apis.length > 0 && <span className="min-w-0 truncate text-2xs text-gray-500">· {apis.join(' · ')}</span>}
        </button>
      </li>
    );
  };

  const folder = (d: Folder, depth: number): ReactNode => (
    <li key={`${depth}-${d.name}`}>
      <div className="flex items-center gap-1 px-2 py-0.5 text-2xs font-mono text-gray-500" style={{ paddingLeft: `${0.5 + depth * 1}rem` }}>
        <span aria-hidden>▾</span>
        {d.name}/
      </div>
      <ul>
        {d.folders.map((x) => folder(x, depth + 1))}
        {d.files.map((f) => fileRow(f, depth + 1))}
      </ul>
    </li>
  );

  return (
    <nav aria-label="생성 파일" className="rounded-lg border border-grayBlue-200 py-1.5 max-h-72 overflow-y-auto scrollbar-thin">
      <ul className="flex flex-col gap-0.5 px-1">
        <li className="flex items-center gap-1">
          <button
            type="button"
            aria-pressed={selected === null}
            onClick={() => onSelect(null)}
            className={cn(row, 'flex-1 w-auto', selected === null ? 'bg-blue-50 text-blue-800 ring-1 ring-blue-800 font-semi' : 'text-gray-800 hover:bg-grayBlue-50')}
          >
            전체 합본
          </button>
          <button
            type="button"
            aria-expanded={!folded}
            title={folded ? '파일 목록 펼치기' : '파일 목록 접기'}
            onClick={() => setFolded(!folded)}
            className="shrink-0 flex items-center gap-1 rounded-md px-2 py-1 text-2xs text-gray-500 hover:bg-grayBlue-50 hover:text-blue-800"
          >
            파일 {files.length}개 <span aria-hidden>{folded ? '▸' : '▾'}</span>
          </button>
        </li>
        {folded
          ? pickedFile && fileRow(pickedFile, 0, true)
          : root.name
            ? folder(root, 0)
            : [...root.folders.map((x) => folder(x, 0)), ...root.files.map((f) => fileRow(f, 0))]}
      </ul>
    </nav>
  );
}
