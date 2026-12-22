import { type ReactNode, useEffect, useState } from 'react';
import { STRUCTURES, structureSample, type StructureId, type StructureRule } from '@/shared/config/structure';
import { useStructure } from '@/shared/lib/project';
import { baseName, buildPathTree, compactPathTree, type PathFolder } from '@/shared/lib/pathTree';
import { ChoiceCard, cn, MarkBadge, Modal, ToolButton } from '@/shared/ui';

type Sample = ReturnType<typeof structureSample>[number];

/** 단계 색 — 1단계 API · 2단계 폼 · 3단계 화면 (범례와 같은 색) */
const STEP_TONE = { 1: 'text-blue-800', 2: 'text-teal-700', 3: 'text-amber-700' } as const;

/**
 * 폴더 모양 — 상품 API(1단계) + 상품 등록 폼(2단계) + 상품 목록 화면(3단계)이 놓일 곳을 폴더별 한 줄로.
 * 폴더 이름은 진하게, 그 폴더에 바로 든 파일은 같은 줄에 작게 (단계 색). 하위 폴더 하나뿐이면 한 줄로 합친다.
 */
function StructureShape({ rule }: { rule: StructureRule }) {
  const root = compactPathTree(buildPathTree(structureSample(rule), (p) => p.path));
  const files = (list: Sample[]) => list.map((f) => <span key={f.path} className={cn('break-all', STEP_TONE[f.step])}>{baseName(f.path)}</span>);
  const folder = (d: PathFolder<Sample>, depth: number): ReactNode => (
    <li key={d.name}>
      {/* 파일이 넘치면 폴더 이름 오른쪽 칸 안에서 줄을 바꾼다 (폴더 이름 밑으로 내려가지 않게) */}
      <div className="flex items-baseline gap-x-2" style={{ paddingLeft: `${depth * 0.875}rem` }}>
        <span className="shrink-0 font-semi text-gray-900">{d.name}/</span>
        {d.files.length > 0 && <span className="flex min-w-0 flex-wrap gap-x-2">{files(d.files)}</span>}
      </div>
      {d.folders.length > 0 && <ul>{d.folders.map((x) => folder(x, depth + 1))}</ul>}
    </li>
  );
  return (
    <ul className="flex flex-col gap-0.5 rounded-md bg-gray-50 px-2.5 py-2 font-mono text-[11px] leading-snug">
      {root.name ? folder(root, 0) : root.folders.map((x) => folder(x, 0))}
    </ul>
  );
}

/**
 * 폴더 구조 고르기 창 — 처음 열 때(first) 한 번, 이후 헤더 "구조" 버튼으로.
 * 카드마다 이름(강조) · 핵심 한 줄 · 특징 · 폴더 모양 · 이런 팀에. 고른 뒤 버튼을 눌러야 바뀐다.
 */
export function StructureDialog({ open, first, onClose }: { open: boolean; first?: boolean; onClose: () => void }) {
  const [current, setCurrent] = useStructure();
  const [sel, setSel] = useState<StructureId>(current);
  useEffect(() => {
    if (open) setSel(current);
  }, [open, current]);
  const apply = () => {
    setCurrent(sel);
    onClose();
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      width="md:w-[min(1144px,92vw)]"
      title={first ? '폴더 구조 고르기 — 처음 한 번' : '폴더 구조'}
      desc="생성 파일을 넣을 경로와 import 가 이 구조를 따릅니다. 모든 단계(API 연동 · 상태 · 폼 · 이후 단계)가 같은 구조를 쓰고, 헤더의 '구조' 버튼에서 언제든 바꿀 수 있습니다."
      footer={
        <>
          <ToolButton onClick={onClose}>{first ? '나중에 (지금 구조로 시작)' : '닫기'}</ToolButton>
          <ToolButton mode="primary" onClick={apply}>
            {first ? '이 구조로 시작' : '적용'}
          </ToolButton>
        </>
      }
    >
      <p className="mb-2 flex flex-wrap items-center gap-x-3 text-2xs text-gray-500">
        예: 상품 API · 상품 등록 폼 · 상품 목록 화면이 놓이는 곳
        <span className={STEP_TONE[1]}>■ 1단계 API</span>
        <span className={STEP_TONE[2]}>■ 2단계 폼</span>
        <span className={STEP_TONE[3]}>■ 3단계 화면</span>
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2" role="radiogroup" aria-label="폴더 구조">
        {STRUCTURES.map((r) => (
          <ChoiceCard
            key={r.id}
            on={sel === r.id}
            size="lg"
            title={
              <span className="flex flex-wrap items-center gap-1.5">
                {r.short}
                {r.tag && <MarkBadge tone={r.id === 'fsd' ? 'info' : 'muted'}>{r.tag}</MarkBadge>}
                {r.id === current && <MarkBadge tone="ok">✓ 지금 구조</MarkBadge>}
              </span>
            }
            onClick={() => setSel(r.id)}
            addClass="flex flex-col gap-2 min-w-0 px-4 py-3"
          >
            <span className="text-sm font-semi text-gray-800 break-keep">{r.tagline}</span>
            <ul className="flex flex-col gap-0.5 text-2xs text-gray-600 break-keep">
              {r.points.map((p) => (
                <li key={p} className="flex gap-1.5">
                  <span aria-hidden className="text-gray-400">·</span>
                  {p}
                </li>
              ))}
            </ul>
            <StructureShape rule={r} />
            <span className="mt-auto text-2xs text-gray-500 break-keep">
              <span className="font-semi text-gray-700">이런 팀에</span> {r.when}
            </span>
          </ChoiceCard>
        ))}
      </div>
    </Modal>
  );
}
