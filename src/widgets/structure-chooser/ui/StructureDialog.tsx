import { useEffect, useState } from 'react';
import { STRUCTURES, structureSample, type StructureId } from '@/shared/config/structure';
import { useStructure } from '@/shared/lib/project';
import { ChoiceCard, cn, Modal, ToolButton } from '@/shared/ui';

/**
 * 폴더 구조 고르기 창 — 처음 열 때(first) 한 번, 이후 헤더 "구조" 버튼으로.
 * 카드마다 설명 · 어떤 팀에 · 상품 API(1단계) + 상품 등록 폼(2단계)이 놓일 경로. 고른 뒤 버튼을 눌러야 바뀐다.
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
      width="md:w-[880px]"
      title={first ? '폴더 구조 고르기 — 처음 한 번' : '폴더 구조'}
      desc="생성 파일을 넣을 경로와 파일끼리의 import 가 이 구조를 따릅니다. 모든 단계(API 연동 · 상태 · 폼 · 이후 단계)가 같은 구조를 씁니다. 언제든 헤더의 '구조' 버튼에서 바꿀 수 있습니다."
      footer={
        <>
          <ToolButton onClick={onClose}>{first ? '나중에 (지금 구조로 시작)' : '닫기'}</ToolButton>
          <ToolButton mode="primary" onClick={apply}>
            {first ? '이 구조로 시작' : '적용'}
          </ToolButton>
        </>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2" role="radiogroup" aria-label="폴더 구조">
        {STRUCTURES.map((r) => {
          const on = sel === r.id;
          return (
            <ChoiceCard key={r.id} on={on} title={<>{r.label}{r.id === current && <span className="ml-2 text-2xs font-normal text-gray-400">지금 구조</span>}</>} onClick={() => setSel(r.id)} addClass="flex flex-col gap-1 min-w-0">
              <span className="text-2xs text-gray-600 break-keep">{r.desc}</span>
              <span className="text-2xs text-gray-400 break-keep">{r.when}</span>
              <span className="mt-1 flex flex-col gap-0.5 rounded-md bg-gray-50 px-2 py-1.5">
                {structureSample(r).map((p) => (
                  <span key={p.path} className="flex items-baseline gap-1.5 min-w-0">
                    <span className={cn('shrink-0 text-3xs font-semi', p.step === 1 ? 'text-blue-800' : 'text-teal-700')}>{p.step}단계</span>
                    <code className="min-w-0 break-all font-mono text-[11px] text-gray-700">{p.path}</code>
                  </span>
                ))}
              </span>
            </ChoiceCard>
          );
        })}
      </div>
    </Modal>
  );
}
