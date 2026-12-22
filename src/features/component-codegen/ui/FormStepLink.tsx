import { type ApiInput, apiItemKey } from '@/entities/api';
import { menuHref, STATE_FORM_MENU_ID, STORAGE_KEY } from '@/shared/config/storage';
import { save } from '@/shared/lib/io';
import { IconLabel, ToolLink } from '@/shared/ui';

/** 2단계 상태 · 폼으로 이동 — 가져온 API 가 있으면 2단계가 그 API 를 가져온 채로 열린다 (1단계에 쌓인 API 일 때) */
export function FormStepLink({ api, label }: { api: ApiInput | null; label: string }) {
  return (
    <ToolLink href={menuHref(STATE_FORM_MENU_ID)} onClick={() => api && save(STORAGE_KEY.form.pick, apiItemKey(api))}>
      <IconLabel icon="arrow" size="sm">{label}</IconLabel>
    </ToolLink>
  );
}
