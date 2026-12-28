/**
 * 페이지 조립(4단계) 미리 보기 — 1 · 2 · 3단계 코드를 같은 레벨로 함께 만들어, 라우트 파일(page.tsx)을 주소에 맞춰 그린다.
 */
import type * as RTK from '@reduxjs/toolkit';
import type { QueryClient } from '@tanstack/react-query';
import type { ComponentType } from 'react';
import { analyzeScreen, type ApiInput, apiItemKey, type ComponentInput, defaultComponentSettings, defaultFormSettings, isDirectForm, isPropField, screenCall } from '@/entities/api';
import { generateComponent } from '@/features/component-codegen';
import { generateForm } from '@/features/form-codegen';
import { type PageInput, type PageSettings, pageRoutes, screensOf } from '@/features/page-codegen';
import { COMPONENT_ID, workspaceKeys } from '@/shared/config/storage';
import type { Level, OutputFile, Variants } from '@/shared/lib/generator';
import { loadRaw } from '@/shared/lib/io';
import { bulkFailOverride, bulkPlan, statusOverride } from './buildComponentPreview';
import { validationOverride } from './buildFormPreview';
import { matchRoute, type PreviewNavigation } from './navigation';
import { buildRuntime, type PreviewScenario, type Runtime } from './runtime';

export interface PagePreviewOptions {
  input: PageInput;
  /** 상세 · 수정부터 여는 묶음의 주소 값 — 없으면 1 */
  item?: string;
  settings: PageSettings;
  level: Level;
  variants: Variants;
  /** 4단계 생성 결과 */
  files: OutputFile[];
  scenario: PreviewScenario;
  rows: number | null;
  onChange: () => void;
  onAlert: (m: string) => void;
}

export interface PagePreviewRuntime {
  /** 주소에 맞는 페이지 — 없으면 null (404) */
  pageAt: (url: string) => { path: string; View: ComponentType } | null;
  nav: PreviewNavigation;
  routes: ReturnType<typeof pageRoutes>;
  client: QueryClient;
  store?: RTK.EnhancedStore;
  exchanges: Runtime['exchanges'];
  /** 첫 화면의 검색 조건을 목 서버가 어떤 필드로 거르는지 */
  filters: Runtime['filters'];
  /** 함께 만든 2 · 3단계 파일 수 */
  screenFiles: number;
  serverField?: string;
}

export function buildPagePreview(o: PagePreviewOptions): PagePreviewRuntime {
  const screens = screensOf(o.input);
  const shape = loadRaw<Variants>(workspaceKeys(COMPONENT_ID).variants, {}).shape ?? 'table';
  const settings = { ...defaultComponentSettings(), sharedUiPath: o.settings.sharedUiPath };
  const needsForm = (s: ComponentInput) => !!s.form && (analyzeScreen(s.api!).kind === 'form' || screenCall(s, o.level).search);
  // 두 화면이 같은 파일(표시 도우미 · store)을 만들면 앞의 것 — 첫 화면의 검색 상태가 store 를 쓴다
  const made = new Map<string, OutputFile>();
  for (const s of screens)
    for (const f of [...(needsForm(s) ? generateForm(s.form!, defaultFormSettings(), o.level, { flavor: s.flavor, store: s.store }).files : []), ...generateComponent(s, settings, o.level, { ...o.variants, shape }).files]) if (!made.has(f.path)) made.set(f.path, f);

  const main = o.input.main;
  const a = main?.api ? analyzeScreen(main.api) : null;
  const plan = main ? bulkPlan(main) : null;
  const form = o.input.form?.form ?? o.input.edit?.form;
  // 삭제한 항목은 목록에서도 빠지게
  const gone = a?.kind === 'list' && a.idKey && o.input.remove?.api ? [{ api: o.input.remove.api, rowKey: main!.detail?.field ?? a.idKey, idName: null, field: null }] : [];
  const serverField = form?.fields.find((f) => f.name.trim() && !isPropField(form, f))?.name.trim();
  const apis = new Map<string, ApiInput>();
  for (const api of [...screens.map((s) => s.api!), ...(o.input.edit?.source ? [o.input.edit.source] : []), ...(plan ? [plan.bulk.api] : [])]) apis.set(apiItemKey(api), api);
  const routes = pageRoutes(o.input);
  const urls = routes.map((r) => r.url);
  const rt = buildRuntime({
    apis: [...apis.values()],
    level: o.level,
    // 함께 출력한 화면 코드(⚙ 의 import 경로로 만든 것)는 위에서 만든 것으로 대신한다
    files: [...made.values(), ...o.files.filter((f) => !made.has(f.path))],
    scenario: o.scenario,
    override: o.scenario === 'validation' && form ? validationOverride(defaultFormSettings(), serverField) : o.scenario === 'bulkFail' && plan ? bulkFailOverride(plan.bulk.api.method) : o.scenario.startsWith('status') ? statusOverride(screens, o.scenario) : undefined,
    store: main?.form && screenCall(main, o.level).search && !isDirectForm(main.form) ? main.store : undefined,
    list: a?.kind === 'list' ? { pageStart: a.pageStart, pageSize: main!.pageSize || undefined, more: !!main!.more && !!a.more && o.level >= 2, grow: o.rows == null ? undefined : { count: o.rows, idKey: a.idKey, columns: a.columns } } : undefined,
    rowEdits: [...(plan ? [plan.edits] : []), ...gone],
    navigation: { start: routes.find((r) => r.slot === 'main')?.url ?? routes.find((r) => r.slot === 'form')?.url ?? routes[0].url.replace(/\[[^\]]+\]/, () => encodeURIComponent(o.item ?? '1')), routes: urls },
    sharedUiPath: o.settings.sharedUiPath,
    onChange: o.onChange,
    onAlert: o.onAlert,
  });
  return {
    pageAt: (url) => {
      const hit = matchRoute(urls, url.split('?')[0]);
      const route = hit && routes.find((r) => r.url === hit.route);
      if (!route) return null;
      const View = rt.load(route.path).default as ComponentType | undefined;
      if (typeof View !== 'function') throw new Error(`${route.path} 에 페이지(default export)가 없습니다.`);
      return { path: route.path, View };
    },
    nav: rt.nav,
    routes,
    client: rt.client,
    store: rt.reduxStore,
    exchanges: rt.exchanges,
    filters: rt.filters,
    screenFiles: made.size,
    serverField,
  };
}
