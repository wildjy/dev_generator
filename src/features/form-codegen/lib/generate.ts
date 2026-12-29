/** 상태 · 폼 생성 — 레벨 · 출력 방식(폼 방식 · 화면 상태)별 파일 묶음 */
import type { FormInput, FormSettings } from '../model/form';
import type { GenerateResult, Level, OutputFile, Variants } from '@/shared/lib/generator';
import { pathOf, type StructureId } from '@/shared/config/structure';
import { argShape, type Ctx, makeCtx } from './core';
import { hookBody, hookLibImports, hookModelNames } from './genHook';
import { modelBody, modelImports } from './genModel';
import { storeFiles } from './genStore';
import { viewParts } from './core';
import { isDirectForm, sharedUiImports } from '@/entities/api';
import { generateList, listInfo } from './genList';

const file = (path: string, code: string[]): OutputFile => ({ label: path.split('/').pop()!, path, code: code.join('\n').replace(/\n{3,}/g, '\n\n') + '\n' });

const reactImport = (values: string[], types: string[]) => {
  const all = [...new Set(values)].sort().concat([...new Set(types)].sort().map((t) => `type ${t}`));
  return all.length ? [`import { ${all.join(', ')} } from 'react';`] : [];
};
const named = (values: string[], types: string[], from: string) => {
  const v = [...new Set(values)];
  const t = [...new Set(types)].filter((x) => !v.includes(x));
  const all = [...v, ...t.map((x) => `type ${x}`)];
  return all.length ? [`import { ${all.join(', ')} } from '${from}';`] : [];
};

/** 경고 — 입력칸 없이 예시 값으로 보내는 값, 입력칸이 없는 필수 인자 */
function warningsOf(c: Ctx): string[] {
  const w: string[] = [];
  if (c.input.fixed.length) w.push(`입력칸이 없는 본문 값 ${c.input.fixed.map((f) => f.name).join(', ')} 은(는) 예시 값 그대로 보냅니다 (객체 배열 · 깊은 중첩). 화면에 맞게 바꾸세요.`);
  const names = new Set([...c.fields, ...c.ids].map((i) => i.key));
  const missing = argShape(c).items.filter((it) => it.from === 'param' && !names.has(it.name));
  if (missing.length) w.push(`요청 인자 ${missing.map((m) => m.name).join(', ')} 에 맞는 입력칸이 없습니다 (undefined 로 보냄).`);
  return w;
}

function level1(c: Ctx): OutputFile[] {
  const hookLib = hookLibImports(c);
  const view = viewParts(c, undefined, { kit: c.kit });
  const rq = c.kind === 'search' ? ["import { useQuery } from '@tanstack/react-query';"] : [];
  return [
    file(c.files.view, [
      `'use client';`,
      '',
      ...reactImport([...hookLib.react, ...view.react], hookLib.reactTypes),
      ...hookLib.lines,
      ...rq,
      ...sharedUiImports(view.shared, c.settings.sharedUiPath),
      ...modelImports(c),
      `import { ${c.spec.fnName} } from '${c.apiFrom(c.files.view)}';`,
      '',
      ...modelBody(c),
      '',
      ...hookBody(c),
      '',
      ...view.body,
    ]),
  ];
}

function split(c: Ctx): OutputFile[] {
  const n = c.n;
  const model = file(c.files.model, [`/** ${c.input.description || n.form} — 폼 모델 (입력칸 값 · 기본값 · 검증 · 요청 값 변환) */`, ...modelImports(c), '', ...modelBody(c)]);
  const hookLib = hookLibImports(c);
  const hm = hookModelNames(c);
  const hook = file(c.files.hook, [
    ...reactImport(hookLib.react, hookLib.reactTypes),
    ...hookLib.lines,
    ...(c.kind === 'form' ? [`import { ${c.spec.hookName} } from '${c.hookFrom(c.files.hook)}';`] : []),
    ...named(hm.values, hm.types, c.imp(c.files.hook, c.files.model)),
    '',
    ...hookBody(c),
  ]);
  // 로그인 · 입력칸 없는 화면은 열고 닫을 것이 없어 화면 상태를 만들지 않는다
  const st = isDirectForm(c.input) ? null : storeFiles(c);
  const view = viewParts(c, st?.provider, { kit: c.kit });
  const viewModel = named([...(c.kind === 'search' ? [n.toArgs, ...(c.level >= 3 ? [n.toValues] : [])] : []), ...view.model], c.kind === 'search' ? [n.data] : [], c.imp(c.files.view, c.files.model));
  const viewFile = file(c.files.view, [
    `'use client';`,
    '',
    ...reactImport(view.react, []),
    ...sharedUiImports(view.shared, c.settings.sharedUiPath),
    ...(c.kind === 'search' ? [`import { ${c.spec.hookName} } from '${c.hookFrom(c.files.view)}';`] : []),
    ...named([n.hook], view.hookTypes, c.imp(c.files.view, c.files.hook)),
    ...viewModel,
    ...(st ? [`import { ${[st.provider, n.screen].filter(Boolean).join(', ')} } from '${c.imp(c.files.view, st.screenPath)}';`] : []),
    '',
    ...view.body,
  ]);
  return [model, hook, ...(st?.files ?? []), viewFile];
}

/**
 * 폼 슬라이스 공개 API (FSD — features/{폼}/index.ts) — 생성 파일 전부를 export * (app/store.ts 는 앱 쪽이라 빼고).
 * 폼 슬라이스가 없는 구조에서 1단계 도메인 폴더에 공개 API 가 있으면(도메인 폴더형) 화면을 내보낼 줄을 안내한다
 */
function publicApi(c: Ctx, files: OutputFile[]): { files: OutputFile[]; warnings: string[] } {
  const own = files.filter((f) => f.path !== c.files.appStore);
  if (c.files.index) {
    const index = c.files.index;
    return { files: [...files, file(index, [`/** ${c.input.description || c.n.view} — 폼 슬라이스 공개 API (밖에서는 이 파일로만 가져온다) */`, ...own.map((f) => `export * from '${c.imp(index, f.path)}';`)])], warnings: [] };
  }
  const domainIndex = pathOf(c.rule, 'index', { d: c.spec.domain });
  if (!domainIndex) return { files, warnings: [] };
  return { files, warnings: [`밖(페이지 등)에서 화면을 쓰려면 1단계 공개 API ${domainIndex} 에 export * from '${c.imp(domainIndex, c.files.view)}'; 을 더하세요.`] };
}

/** structure 를 주지 않으면 프레임 공통 폴더 구조(shared/lib/project)를 따른다 */
export function generateForm(input: FormInput, settings: FormSettings, level: Level, variants: Variants = {}, structure?: StructureId): GenerateResult {
  if (!input.api) return { files: [], warnings: ['가져올 API 가 없습니다.'] };
  const c = makeCtx(input, settings, level, variants, structure);
  if (c.list) {
    const info = listInfo(c);
    const pub = publicApi(c, generateList(c));
    return {
      files: pub.files,
      warnings: [
        '조건이 없는 조회 — 목록 화면(불러와 하나 고르기)만 만듭니다. 폼 방식(useState / react-hook-form)은 쓰지 않습니다.',
        ...(info ? [] : ['응답에서 목록(배열)을 찾지 못해 응답을 그대로 보여 줍니다. 1단계 "응답 예시" 를 넣으면 목록으로 그립니다.']),
        ...pub.warnings,
      ],
    };
  }
  const pub = publicApi(c, level === 1 ? level1(c) : split(c));
  return { files: pub.files, warnings: [...warningsOf(c), ...pub.warnings] };
}

export { makeCtx };
