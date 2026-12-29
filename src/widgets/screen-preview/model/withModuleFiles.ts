/** 모듈 조립 출력 — 틀 · 페이지에 화면 코드(2 · 3단계)와 API 코드(1단계)를 더해 사이트 하나로 만든다 */
import { analyzeScreen, type ApiInput, apiItemKey, type ApiSettings, defaultComponentSettings, defaultFormSettings, loadApiSettings, loadApiStack, screenCall } from '@/entities/api';
import { generateApiStack } from '@/features/api-codegen';
import { generateComponent } from '@/features/component-codegen';
import { generateForm } from '@/features/form-codegen';
import { buildSite, type ModuleInput, type ModuleSettings } from '@/features/module-codegen';
import type { GenerateResult, Level, OutputFile, Variants } from '@/shared/lib/generator';
import type { StructureId } from '@/shared/config/structure';

/**
 * 함께 만들 1단계 API — 사이트가 쓰는 것 + 쌓아 둔 같은 도메인의 것.
 * 도메인마다 파일 하나라, 쓰는 것만 만들면 전에 받은 파일의 다른 함수가 지워진다
 */
export function siteApis(v: ModuleInput, stack: ApiInput[]): ApiInput[] {
  const own = Object.values(v.apis);
  const domains = new Set(own.map((a) => a.domain));
  const keys = new Set(own.map(apiItemKey));
  const all = [...own, ...stack.filter((a) => domains.has(a.domain) && !keys.has(apiItemKey(a)) && !own.some((o) => o.domain === a.domain && o.fnName === a.fnName))];
  // 저장한 뒤 목록 · 상세가 새 값으로 — 비워 둔 변경 API 는 같은 도메인의 조회를 다시 불러온다
  return all.map((a) => (a.purpose === 'mutation' && !a.invalidateKeys.trim() ? { ...a, invalidateKeys: all.filter((q) => q.purpose === 'query' && q.domain === a.domain).map((q) => q.fnName).join(', ') } : a));
}

export interface ModuleFilesOptions {
  apiSettings?: ApiSettings;
  stack?: ApiInput[];
}

export function moduleFiles(v: ModuleInput, settings: ModuleSettings, level: Level, variants: Variants, structure: StructureId | undefined, o: ModuleFilesOptions = {}): GenerateResult {
  const site = buildSite(v, settings, level, variants, structure);
  if (!site.files.length) return { files: site.files, warnings: site.warnings };
  const files = new Map<string, OutputFile>(site.files.map((f) => [f.path, f]));
  const warnings = new Set(site.warnings);
  const put = (list: OutputFile[], who: string) => {
    for (const f of list) {
      const prev = files.get(f.path);
      if (prev && prev.code !== f.code) throw new Error(`${f.path} 를 "${who}" 와 다른 것이 서로 다르게 만듭니다 — 이름이나 도메인을 바꿔 주세요.`);
      files.set(f.path, f);
    }
  };
  const own: Variants = { ...variants };
  const cs = { ...defaultComponentSettings(), sharedUiPath: settings.sharedUiPath };
  for (const { screen, shape } of site.screens) {
    const who = screen.description || screen.name;
    if (screen.form && (analyzeScreen(screen.api!).kind === 'form' || screenCall(screen, level).search)) {
      const r = generateForm(screen.form, defaultFormSettings(), level, { flavor: screen.flavor, store: screen.store }, structure);
      put(r.files, who);
      r.warnings.forEach((w) => warnings.add(`${who}: ${w}`));
    }
    const r = generateComponent(screen, cs, level, { ...own, shape }, structure);
    put(r.files, who);
    r.warnings.forEach((w) => warnings.add(`${who}: ${w}`));
  }
  const apis = siteApis(v, o.stack ?? loadApiStack());
  if (apis.length) {
    const s = o.apiSettings ?? loadApiSettings();
    const r = generateApiStack(apis, structure ? { ...s, structure } : s, level);
    put(r.files, 'API');
    r.warnings.forEach((w) => warnings.add(w));
  }
  return { files: [...files.values()], warnings: [...warnings] };
}

export const generateModuleSite = (v: ModuleInput, settings: ModuleSettings, level: Level, variants: Variants, project?: { structure?: StructureId }) => moduleFiles(v, settings, level, variants, project?.structure);
