import { Field, Input } from '@/shared/ui';
import type { ApiSettings } from '@/entities/api';

/** ⚙ 프로젝트 설정 팝업 — apiClient · import 경로 · prefix */
export function ApiSettingsForm({ value: s, onChange }: { value: ApiSettings; onChange: (n: ApiSettings) => void }) {
  const set = <K extends keyof ApiSettings>(k: K, val: ApiSettings[K]) => onChange({ ...s, [k]: val });
  return (
    <div className="flex flex-col gap-4">
      <Field label="apiClient import 문">
        <Input mono value={s.apiClientImport} onChange={(e) => set('apiClientImport', e.target.value)} />
      </Field>
      <Field label="ky 인스턴스 호출식" hint="예: apiClient() / apiClientFor(process.env.NEXT_PUBLIC_API_URL)">
        <Input mono value={s.apiClientCall} onChange={(e) => set('apiClientCall', e.target.value)} />
      </Field>
      <Field label="타입 파일 import 경로" hint="{domain} 은 도메인명으로 치환">
        <Input mono value={s.typesImportPath} onChange={(e) => set('typesImportPath', e.target.value)} />
      </Field>
      <Field label="api 파일 import 경로 (queries 파일 기준)">
        <Input mono value={s.apiImportPath} onChange={(e) => set('apiImportPath', e.target.value)} />
      </Field>
      <Field label="URL 에서 제거할 prefix" hint="apiClient 의 prefixUrl 에 이미 포함된 경로">
        <Input mono value={s.stripPrefix} onChange={(e) => set('stripPrefix', e.target.value)} placeholder="/api/v1" />
      </Field>
    </div>
  );
}
