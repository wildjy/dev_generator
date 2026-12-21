import { Field, Input, SelectBox, StructurePicker } from '@/shared/ui';
import { useStructure } from '@/shared/lib/project';
import type { ApiSettings } from '@/entities/api';
import { ERROR_TYPES } from '../model/constants';

/** ⚙ 프로젝트 설정 팝업 — apiClient · import 경로 · prefix · 오류 타입 · sharedUI 경로 */
export function ApiSettingsForm({ value: s, onChange }: { value: ApiSettings; onChange: (n: ApiSettings) => void }) {
  const [structure] = useStructure();
  const set = <K extends keyof ApiSettings>(k: K, val: ApiSettings[K]) => onChange({ ...s, [k]: val });
  const err = s.errorType?.trim() || 'Error';
  const preset = ERROR_TYPES.find((t) => t.value === err && t.value !== '__custom');
  const pickError = (val: string) => {
    const t = ERROR_TYPES.find((x) => x.value === val)!;
    onChange({ ...s, errorType: val === '__custom' ? 'ApiError' : val, errorImport: t.importLine });
  };
  return (
    <div className="flex flex-col gap-4">
      <Field label="폴더 구조" hint="모든 단계 공통 — 생성 파일을 넣을 경로와 파일끼리의 import 가 이 구조를 따릅니다 (헤더 '구조' 버튼 · 출력 패널 '생성 파일' 위에서도 바꿀 수 있음)">
        <StructurePicker />
      </Field>
      <Field label="apiClient import 문">
        <Input mono value={s.apiClientImport} onChange={(e) => set('apiClientImport', e.target.value)} />
      </Field>
      <Field label="ky 인스턴스 호출식" hint="예: apiClient() / apiClientFor(process.env.NEXT_PUBLIC_API_URL)">
        <Input mono value={s.apiClientCall} onChange={(e) => set('apiClientCall', e.target.value)} />
      </Field>
      {structure === 'flat' && (
        <>
          <Field label="타입 파일 import 경로 (평면 구조)" hint="{domain} 은 도메인명으로 치환. 다른 구조는 파일 경로에서 계산합니다">
            <Input mono value={s.typesImportPath} onChange={(e) => set('typesImportPath', e.target.value)} />
          </Field>
          <Field label="api 파일 import 경로 (평면 구조 · queries 파일 기준)">
            <Input mono value={s.apiImportPath} onChange={(e) => set('apiImportPath', e.target.value)} />
          </Field>
        </>
      )}
      <Field label="URL 에서 제거할 prefix" hint="apiClient 의 prefixUrl 에 이미 포함된 경로">
        <Input mono value={s.stripPrefix} onChange={(e) => set('stripPrefix', e.target.value)} placeholder="/api/v1" />
      </Field>
      <Field label="훅 오류 타입 (L3 이상)" hint="useQuery · useMutation 의 error 타입. 팀 전체에 한 번에 정하려면 DefaultError + Register 를 권장 (API 코드 패턴 가이드 참고)">
        <SelectBox value={preset ? preset.value : '__custom'} options={ERROR_TYPES.map(({ value, label }) => ({ value, label }))} onChange={pickError} />
        {!preset && <Input mono value={err} onChange={(e) => set('errorType', e.target.value)} placeholder="ApiError" />}
      </Field>
      {(!preset || err === 'HTTPError') && (
        <Field label="오류 타입 import 문">
          <Input mono value={s.errorImport ?? ''} onChange={(e) => set('errorImport', e.target.value)} placeholder="import type { ApiError } from '@/shared/api';" />
        </Field>
      )}
      <Field label="sharedUI 경로 (API 테스트 › 실사용 화면)" hint="sharedUI 버전 화면 코드의 import 경로. 예: @/shared/ui/sharedUI → @/shared/ui/sharedUI/Button">
        <Input mono value={s.sharedUiPath ?? ''} onChange={(e) => set('sharedUiPath', e.target.value)} placeholder="@/shared/ui/sharedUI" />
      </Field>
    </div>
  );
}
