import type { ComponentSettings } from '@/entities/api';
import { defaultComponentSettings } from '@/entities/api';
import { generateComponent } from '@/features/component-codegen';
import type { PageInput, PageSettings } from '@/features/page-codegen';
import { COMPONENT_ID, workspaceKeys } from '@/shared/config/storage';
import type { Generator, OutputFile, Variants } from '@/shared/lib/generator';
import { loadRaw } from '@/shared/lib/io';

type Generate = Generator<PageInput, PageSettings>['generate'];

/** 4단계 출력에 3단계 화면 코드를 덧붙인다 (켰을 때) — 3단계의 설정 · 모양(표 / 카드)으로, 레벨 · 키트는 4단계와 같게 */
export const withScreenFiles =
  (generate: Generate): Generate =>
  (input, settings, level, variants, project) => {
    const r = generate(input, settings, level, variants, project);
    if (!input.withScreens || !r.files.length) return r;
    const keys = workspaceKeys(COMPONENT_ID);
    const own: ComponentSettings = { ...defaultComponentSettings(), ...loadRaw<Partial<ComponentSettings>>(keys.settings, {}), sharedUiPath: settings.sharedUiPath };
    const shape = loadRaw<Variants>(keys.variants, {}).shape ?? 'table';
    const made = new Map<string, OutputFile>();
    const warnings: string[] = [];
    for (const s of [input.main, input.detail, input.form]) {
      if (!s?.api) continue;
      const x = generateComponent(s, own, level, { ...variants, shape }, project?.structure);
      warnings.push(...x.warnings);
      // 두 화면이 같이 쓰는 표시 도우미는 한 번만
      for (const f of x.files) if (!made.has(f.path)) made.set(f.path, f);
    }
    return { files: [...r.files, ...made.values()], warnings: [...r.warnings, ...warnings] };
  };
