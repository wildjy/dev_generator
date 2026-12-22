import { structureOf } from '@/shared/config/structure';
import { useStructure } from '@/shared/lib/project';
import { Field, Input, Notice } from '@/shared/ui';
import type { ComponentSettings } from '../model/types';

/** ⚙ 프로젝트 설정 팝업 — 폴더 구조 안내 · sharedUI 경로 · 1단계 파일 import 경로(평면 구조만) */
export function ComponentSettingsForm({ value: s, onChange }: { value: ComponentSettings; onChange: (n: ComponentSettings) => void }) {
  const set = <K extends keyof ComponentSettings>(k: K, val: ComponentSettings[K]) => onChange({ ...s, [k]: val });
  const rule = structureOf(useStructure()[0]);
  return (
    <div className="flex flex-col gap-4">
      <Notice
        items={[
          `폴더 구조: ${rule.label} — 모든 단계 공통 값입니다 (헤더 '구조' 버튼 · 출력 패널 '생성 파일' 위에서 바꿈). 화면 파일 위치와 1단계 훅 import 가 그 구조대로 정해집니다.`,
          ...(rule.id === 'flat' ? [] : ['평면 구조일 때만 아래에 1단계 import 경로 칸이 보입니다 (다른 구조는 파일 경로에서 계산).']),
        ]}
      />
      <Field label="sharedUI 경로 (UI 키트 sharedUI)" hint="이 폴더 아래 Button · Loading · NoData · Badge · Pagination 을 가져옵니다">
        <Input mono value={s.sharedUiPath} onChange={(e) => set('sharedUiPath', e.target.value)} placeholder="@/shared/ui/sharedUI" />
      </Field>
      {rule.id === 'flat' && (
        <>
          <Field label="조회 훅 import 경로 (L2+, ui/ 기준)" hint="{domain} 은 도메인명으로 치환 — 1단계 queries/{domain}.queries">
            <Input mono value={s.queriesImportPath} onChange={(e) => set('queriesImportPath', e.target.value)} />
          </Field>
          <Field label="API 함수 import 경로 (L1, ui/ 기준)">
            <Input mono value={s.apiImportPath} onChange={(e) => set('apiImportPath', e.target.value)} />
          </Field>
        </>
      )}
    </div>
  );
}
