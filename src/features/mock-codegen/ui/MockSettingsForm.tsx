import { structureOf } from '@/shared/config/structure';
import { useStructure } from '@/shared/lib/project';
import { Notice, Toggle } from '@/shared/ui';
import type { MockSettings } from '../model/types';

/** ⚙ 프로젝트 설정 팝업 — 폴더 구조 안내 · 설정 파일 */
export function MockSettingsForm({ value: s, onChange }: { value: MockSettings; onChange: (n: MockSettings) => void }) {
  const rule = structureOf(useStructure()[0]);
  return (
    <div className="flex flex-col gap-4">
      <Notice items={[`폴더 구조: ${rule.label} — 모든 단계 공통 값입니다. 목은 ${rule.mocks} 아래에, 테스트는 1단계 코드 옆에 놓입니다.`]} />
      <label className="flex flex-wrap items-center gap-2 text-sm">
        <Toggle size="sm" checked={s.withConfig} onChange={(e) => onChange({ ...s, withConfig: e.target.checked })} aria-label="설정 파일도 출력" />
        테스트 도구 설정 파일도 출력
        <span className="text-2xs text-gray-500">vitest.config.ts · jest.config.cjs — 이미 있는 프로젝트는 끕니다.</span>
      </label>
    </div>
  );
}
