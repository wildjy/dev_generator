import { ChipGroup } from '@/shared/ui';
import type { ApiSettings } from '@/entities/api';
import { STRUCTURES, structureOf, type StructureId } from '@/shared/config/structure';

/** 폴더 구조 고르기 — 출력 패널 "생성 파일" 머리 · ⚙ 프로젝트 설정. 바꾸면 경로 · import 가 바로 바뀐다 */
export function StructurePicker({ settings, onSettingsChange, compact }: { settings: ApiSettings; onSettingsChange: (n: ApiSettings) => void; compact?: boolean }) {
  const rule = structureOf(settings.structure);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        {compact && <span className="text-2xs text-gray-500">폴더 구조</span>}
        <ChipGroup<StructureId>
          options={STRUCTURES.map((s) => ({ value: s.id, label: s.label }))}
          value={rule.id}
          onChange={(id) => onSettingsChange({ ...settings, structure: id })}
        />
      </div>
      <p className="text-2xs text-gray-500">
        {rule.desc}
        {!compact && <span className="block text-gray-400">{rule.when}</span>}
      </p>
    </div>
  );
}

/** 출력 패널용 (한 줄 설명) */
export const StructurePickerCompact = (p: { settings: ApiSettings; onSettingsChange: (n: ApiSettings) => void }) => <StructurePicker {...p} compact />;
