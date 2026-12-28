/**
 * UI 컴포넌트(3단계) 미리 보기 — 같은 레벨의 1단계 코드 (+ 입력 · 검색 화면이면 2단계 코드를 같은 출력 방식으로) + 3단계 화면을
 * 브라우저에서 불러와 그린다. 요청은 목 서버(응답 예시).
 */
import type * as RTK from '@reduxjs/toolkit';
import type { QueryClient } from '@tanstack/react-query';
import type { ComponentType } from 'react';
import { analyzeScreen, type ApiInput, bulkActions, buildSpec, defaultFormSettings, isDirectForm, isPropField, propSamples, loadApiSettings, loadSavedTestValues, screenComponent } from '@/entities/api';
import { exampleRowCount } from '@/features/api-test';
import { type ComponentInput, type ComponentSettings, previewProps } from '@/features/component-codegen';
import { generateForm } from '@/features/form-codegen';
import type { Level, OutputFile, Variants } from '@/shared/lib/generator';
import { validationOverride } from './buildFormPreview';
import { buildRuntime, type PreviewScenario, type Runtime } from './runtime';

export const COMPONENT_SCENARIOS: { value: PreviewScenario; label: string; form?: boolean; bulk?: boolean }[] = [
  { value: 'ok', label: '정상' },
  { value: 'slow', label: '느린 응답 (1.5초)' },
  { value: 'validation', label: '서버 검증 오류 (400)', form: true },
  { value: 'bulkFail', label: '일괄 처리 실패', bulk: true },
  { value: '500', label: '500' },
  { value: 'network', label: '네트워크 오류' },
];

export interface ComponentPreviewOptions {
  input: ComponentInput;
  settings: ComponentSettings;
  level: Level;
  variants: Variants;
  /** 3단계 생성 결과 */
  files: OutputFile[];
  scenario: PreviewScenario;
  /** 목 서버의 목록 데이터 개수 — null 이면 응답 예시 그대로 */
  rows?: number | null;
  onChange: () => void;
  onAlert: (m: string) => void;
}

export interface ComponentPreviewRuntime {
  View: ComponentType<Record<string, unknown>>;
  props: Record<string, unknown>;
  name: string;
  client: QueryClient;
  store?: RTK.EnhancedStore;
  exchanges: Runtime['exchanges'];
  filters: Runtime['filters'];
  /** 함께 만든 2단계 파일 수 (입력 · 검색 화면) */
  formFiles: number;
  serverField?: string;
}

/** 데이터 개수를 바꿀 수 있는 목록인지 — 응답 예시에 본보기 행이 있어야 한다 (키 · 값 목록은 제외) */
export function canGrow(api: ApiInput | null): boolean {
  if (!api) return false;
  const a = analyzeScreen(api);
  return a.kind === 'list' && !a.entries && exampleRowCount(buildSpec(api, loadApiSettings(), 1), api.responseExample) > 0;
}

/** 일괄 처리 요청을 하나 걸러 하나씩 실패시킨다 (행마다 보내는 API 는 일부만 실패) — 첫 요청부터 */
export function bulkFailOverride(method: string) {
  let n = 0;
  return (req: Request) => (req.method === method && n++ % 2 === 0 ? new Response(JSON.stringify({ code: 500, message: '처리하지 못했습니다. (목 서버)' }), { status: 500, headers: { 'content-type': 'application/json' } }) : null);
}

/** 목록의 일괄 처리 — 부르는 API 와, 성공하면 목 서버 목록에 반영하는 방법 */
export function bulkPlan(input: ComponentInput) {
  const a = input.api && input.bulk ? analyzeScreen(input.api) : null;
  const bulk = a?.kind === 'list' ? bulkActions(input.api!, [input.bulk!])[0] : undefined;
  return bulk ? { bulk, edits: { api: bulk.api, rowKey: a!.idKey!, idName: bulk.many ? bulk.id.name.trim() : null, field: bulk.pick ? bulk.pick.name.trim() : /^(DELETE)$/.test(bulk.api.method) || /(delete|remove)/i.test(bulk.api.fnName) ? null : undefined } } : null;
}

export function buildComponentPreview(o: ComponentPreviewOptions): ComponentPreviewRuntime {
  const api = o.input.api;
  if (!api) throw new Error('가져온 API 가 없습니다.');
  const a = analyzeScreen(api);
  const kind = a.kind;
  const needsForm = !!o.input.form && (kind === 'form' || (kind === 'list' && o.input.withSearch));
  // 입력 · 검색 화면은 2단계 코드를 같은 레벨 · 폼 방식 · 화면 상태로 함께 만든다 (화면이 그 훅을 가져온다)
  const formFiles = needsForm ? generateForm(o.input.form!, defaultFormSettings(), o.level, { flavor: o.input.flavor, store: o.input.store }).files : [];
  const serverField = kind === 'form' ? o.input.form?.fields.find((f) => f.name.trim() && !isPropField(o.input.form!, f))?.name.trim() : undefined;
  const bulk = bulkPlan(o.input)?.bulk;
  const saved = loadSavedTestValues(api);
  const props: Record<string, unknown> = kind === 'form' && o.input.form ? propSamples(o.input.form, saved) : previewProps(o.input, o.settings, o.level, o.variants, saved);
  // 저장값 없이 채운 props ('test' · 1) 는 검색 조건이 아니다
  const autoValues = Object.entries(props).flatMap(([k, v]) => ((k === 'params' || k === 'body') && v ? Object.keys(v) : [k])).filter((k) => !saved[k]);
  const rt = buildRuntime({
    autoValues,
    // 수정 화면은 지금 값을 주는 상세 조회도 목 서버에
    apis: kind === 'form' && o.input.source ? [api, o.input.source] : bulk ? [api, bulk.api] : [api],
    rowEdits: [bulkPlan(o.input)?.edits ?? []].flat(),
    level: o.level,
    files: [...formFiles, ...o.files],
    scenario: o.scenario,
    override: o.scenario === 'validation' && kind === 'form' ? validationOverride(defaultFormSettings(), serverField) : o.scenario === 'bulkFail' && bulk ? bulkFailOverride(bulk.api.method) : undefined,
    store: needsForm && !isDirectForm(o.input.form) && !(kind === 'form' && o.input.openForm) ? o.input.store : undefined,
    list: kind === 'list' ? { pageStart: a.pageStart, pageSize: o.input.pageSize || undefined, more: !!o.input.more && !!a.more && o.level >= 2, grow: o.rows == null ? undefined : { count: o.rows, idKey: a.idKey, columns: a.columns } } : undefined,
    sharedUiPath: o.settings.sharedUiPath,
    onChange: o.onChange,
    onAlert: o.onAlert,
  });
  const name = screenComponent(o.input);
  const file = o.files.find((f) => f.path.endsWith(`/${name}.tsx`) || f.path === `${name}.tsx`);
  if (!file) throw new Error(`생성 코드에서 화면(${name}.tsx)을 찾지 못했습니다.`);
  const View = rt.load(file.path)[name] as ComponentType<Record<string, unknown>> | undefined;
  if (typeof View !== 'function') throw new Error(`${file.path} 에 ${name} 이(가) 없습니다.`);
  // 행을 누르면 상세로 — 미리 보기에서는 넘긴 값을 알림으로
  if (/\bonSelect\b/.test(file.code)) props.onSelect = (v: unknown) => o.onAlert(`onSelect(${JSON.stringify(v)}) — 실제 화면에서는 상세로 이동`);
  return { View, props, name, client: rt.client, store: rt.reduxStore, exchanges: rt.exchanges, filters: rt.filters, formFiles: formFiles.length, serverField };
}
