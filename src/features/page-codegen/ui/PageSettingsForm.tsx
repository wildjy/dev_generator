import { structureOf } from '@/shared/config/structure';
import { useStructure } from '@/shared/lib/project';
import { Field, Input, Notice } from '@/shared/ui';
import type { PageSettings } from '../model/types';

/** ⚙ 프로젝트 설정 팝업 — 폴더 구조 안내 · sharedUI 경로 */
export function PageSettingsForm({ value: s, onChange }: { value: PageSettings; onChange: (n: PageSettings) => void }) {
  const rule = structureOf(useStructure()[0]);
  return (
    <div className="flex flex-col gap-4">
      <Notice items={[`폴더 구조: ${rule.label} — 모든 단계 공통 값입니다. 라우트 파일은 ${rule.page.route?.replace('{r}{name}', '')} 아래에 놓입니다.`]} />
      <Field label="sharedUI 경로" hint="버튼(UI 키트 sharedUI) · 레이어 팝업 · 블록을 이 폴더에서 가져옵니다">
        <Input mono value={s.sharedUiPath} onChange={(e) => onChange({ ...s, sharedUiPath: e.target.value })} placeholder="@/shared/ui/sharedUI" />
      </Field>
    </div>
  );
}
