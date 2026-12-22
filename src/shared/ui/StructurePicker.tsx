import { useStructure } from '@/shared/lib/project';
import { STRUCTURES, structureOf, type StructureId } from '@/shared/config/structure';
import { ChipGroup } from './sharedUI/Chip/ChipGroup';

/**
 * 폴더 구조 고르기 칩 — 프레임 공통 값(shared/lib/project)을 읽고 쓴다.
 * 각 단계 출력 패널 "생성 파일" 머리(compact) · 1단계 ⚙ 프로젝트 설정. 바꾸면 모든 단계의 경로 · import 가 바로 바뀐다.
 */
export function StructurePicker({ compact }: { compact?: boolean }) {
  const [id, setId] = useStructure();
  const rule = structureOf(id);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        {compact && <span className="text-2xs text-gray-500">폴더 구조</span>}
        <ChipGroup<StructureId> options={STRUCTURES.map((s) => ({ value: s.id, label: s.label }))} value={rule.id} onChange={setId} />
      </div>
      <p className="text-2xs text-gray-500">
        {rule.tagline}
        {!compact && <span className="block text-gray-400">{rule.when}</span>}
      </p>
    </div>
  );
}

/** 출력 패널 "생성 파일" 머리용 (한 줄 설명) — Generator.FilesAside 로 그대로 쓴다 */
export const StructurePickerCompact = () => <StructurePicker compact />;
