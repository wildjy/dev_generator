/**
 * UI 컴포넌트(3단계) 미리 보기 — 같은 레벨의 1단계 코드 (+ 입력 · 검색 화면이면 2단계 코드를 같은 출력 방식으로) + 3단계 화면을
 * 브라우저에서 불러와 그린다. 요청은 목 서버(응답 예시).
 */
import type * as RTK from '@reduxjs/toolkit';
import type { QueryClient } from '@tanstack/react-query';
import type { ComponentType } from 'react';
import { analyzeScreen, defaultFormSettings, loadSavedTestValues } from '@/entities/api';
import { type ComponentInput, type ComponentSettings, previewComponent, previewProps } from '@/features/component-codegen';
import { generateForm } from '@/features/form-codegen';
import type { Level, OutputFile, Variants } from '@/shared/lib/generator';
import { validationOverride } from './buildFormPreview';
import { buildRuntime, type PreviewScenario, type Runtime } from './runtime';

export const COMPONENT_SCENARIOS: { value: PreviewScenario; label: string; form?: boolean }[] = [
  { value: 'ok', label: '정상' },
  { value: 'slow', label: '느린 응답 (1.5초)' },
  { value: 'validation', label: '서버 검증 오류 (400)', form: true },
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
  /** 함께 만든 2단계 파일 수 (입력 · 검색 화면) */
  formFiles: number;
  serverField?: string;
}

export function buildComponentPreview(o: ComponentPreviewOptions): ComponentPreviewRuntime {
  const api = o.input.api;
  if (!api) throw new Error('가져온 API 가 없습니다.');
  const kind = analyzeScreen(api).kind;
  const needsForm = !!o.input.form && (kind === 'form' || (kind === 'list' && o.input.withSearch));
  // 입력 · 검색 화면은 2단계 코드를 같은 레벨 · 폼 방식 · 화면 상태로 함께 만든다 (화면이 그 훅을 가져온다)
  const formFiles = needsForm ? generateForm(o.input.form!, defaultFormSettings(), o.level, { flavor: o.input.flavor, store: o.input.store }).files : [];
  const serverField = kind === 'form' ? o.input.form?.fields.find((f) => f.name.trim())?.name.trim() : undefined;
  const rt = buildRuntime({
    apis: [api],
    level: o.level,
    files: [...formFiles, ...o.files],
    scenario: o.scenario,
    override: o.scenario === 'validation' && kind === 'form' ? validationOverride(defaultFormSettings(), serverField) : undefined,
    store: needsForm ? o.input.store : undefined,
    sharedUiPath: o.settings.sharedUiPath,
    onChange: o.onChange,
    onAlert: o.onAlert,
  });
  const name = previewComponent(o.input);
  const file = o.files.find((f) => f.path.endsWith(`/${name}.tsx`) || f.path === `${name}.tsx`);
  if (!file) throw new Error(`생성 코드에서 화면(${name}.tsx)을 찾지 못했습니다.`);
  const View = rt.load(file.path)[name] as ComponentType<Record<string, unknown>> | undefined;
  if (typeof View !== 'function') throw new Error(`${file.path} 에 ${name} 이(가) 없습니다.`);
  const props: Record<string, unknown> = previewProps(o.input, o.settings, o.level, o.variants, loadSavedTestValues(api));
  // 행을 누르면 상세로 — 미리 보기에서는 넘긴 값을 알림으로
  if (/\bonSelect\b/.test(file.code)) props.onSelect = (v: unknown) => o.onAlert(`onSelect(${JSON.stringify(v)}) — 실제 화면에서는 상세로 이동`);
  return { View, props, name, client: rt.client, store: rt.reduxStore, exchanges: rt.exchanges, formFiles: formFiles.length, serverField };
}
