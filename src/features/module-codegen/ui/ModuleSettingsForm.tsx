import { structureOf } from '@/shared/config/structure';
import { useStructure } from '@/shared/lib/project';
import { Field, Input, Notice } from '@/shared/ui';
import type { ModuleSettings } from '../model/types';

/** ⚙ 프로젝트 설정 팝업 — 폴더 구조 안내 · sharedUI 경로 */
export function ModuleSettingsForm({ value: s, onChange }: { value: ModuleSettings; onChange: (n: ModuleSettings) => void }) {
  const rule = structureOf(useStructure()[0]);
  return (
    <div className="flex flex-col gap-4">
      <Notice items={[`폴더 구조: ${rule.label} — 모든 단계 공통 값입니다. 페이지는 ${rule.page.route?.replace('{r}{name}', '')}(site)/ 아래에 놓입니다.`]} />
      <Field label="sharedUI 경로" hint="슬라이드 · 탭 · 팝업 · 버튼을 이 폴더에서 가져옵니다">
        <Input mono value={s.sharedUiPath} onChange={(e) => onChange({ ...s, sharedUiPath: e.target.value })} placeholder="@/shared/ui/sharedUI" />
      </Field>
    </div>
  );
}
