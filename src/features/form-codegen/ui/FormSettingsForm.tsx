import { structureOf } from '@/shared/config/structure';
import { useStructure } from '@/shared/lib/project';
import { Field, Input, Notice } from '@/shared/ui';
import type { FormSettings } from '../model/form';

/** ⚙ 프로젝트 설정 팝업 — 폴더 구조 안내 · 1단계 파일 import 경로(평면 구조만) · 서버 검증 오류 응답 모양 */
export function FormSettingsForm({ value: s, onChange }: { value: FormSettings; onChange: (n: FormSettings) => void }) {
  const set = <K extends keyof FormSettings>(k: K, val: FormSettings[K]) => onChange({ ...s, [k]: val });
  const rule = structureOf(useStructure()[0]);
  return (
    <div className="flex flex-col gap-4">
      <Notice
        items={[
          `폴더 구조: ${rule.label} — 모든 단계 공통 값입니다 (헤더 '구조' 버튼 · 출력 패널 '생성 파일' 위에서 바꿈). 파일 위치와 1단계 훅 import 가 그 구조대로 정해집니다.`,
          ...(rule.id === 'flat' ? [] : ['평면 구조일 때만 아래에 1단계 import 경로 칸이 보입니다 (다른 구조는 파일 경로에서 계산).']),
        ]}
      />
      <Field label="sharedUI 경로 (UI 키트 sharedUI)" hint="화면 예시가 이 폴더 아래 Button · TextInput · Select · Field 등을 가져옵니다 (3단계 UI 컴포넌트와 같은 부품)">
        <Input mono value={s.sharedUiPath} onChange={(e) => set('sharedUiPath', e.target.value)} placeholder="@/shared/ui/sharedUI" />
      </Field>
      {rule.id === 'flat' && (
        <>
          <Field label="변경 훅 import 경로 (입력 폼, model/ 기준)" hint="{domain} 은 도메인명으로 치환 — 1단계 queries/{domain}.mutations">
            <Input mono value={s.mutationsImportPath} onChange={(e) => set('mutationsImportPath', e.target.value)} />
          </Field>
          <Field label="조회 훅 import 경로 (검색 조건, model/ 기준)" hint="{domain} 은 도메인명으로 치환 — 1단계 queries/{domain}.queries">
            <Input mono value={s.queriesImportPath} onChange={(e) => set('queriesImportPath', e.target.value)} />
          </Field>
          <Field label="API 함수 import 경로 (L1, ui/ 기준)">
            <Input mono value={s.apiImportPath} onChange={(e) => set('apiImportPath', e.target.value)} />
          </Field>
        </>
      )}
      <Field label="서버 검증 오류 응답 (L4 이상)" hint="응답 본문 { 목록: [{ 필드, 메시지 }] } 의 키 이름 — 입력칸 오류로 옮긴다">
        <div className="grid grid-cols-3 gap-2">
          <Input mono value={s.serverErrorsKey} onChange={(e) => set('serverErrorsKey', e.target.value)} placeholder="errors" aria-label="목록 키" />
          <Input mono value={s.serverFieldKey} onChange={(e) => set('serverFieldKey', e.target.value)} placeholder="field" aria-label="필드 키" />
          <Input mono value={s.serverMessageKey} onChange={(e) => set('serverMessageKey', e.target.value)} placeholder="message" aria-label="메시지 키" />
        </div>
      </Field>
    </div>
  );
}
