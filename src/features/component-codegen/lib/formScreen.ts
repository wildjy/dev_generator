/**
 * 입력 · 검색 화면 (3단계 3-B) — 2단계 상태 · 폼이 만든 폼 훅 · 화면 상태 훅을 가져와 sharedUI / Tailwind 부품으로 그린다.
 * 화면 구조는 2단계 화면 예시와 같다 (entities/api 의 formViewParts) — 부품만 바꾸고, 검색 결과 자리에 3단계 목록 화면을 넣는다.
 * 2단계 코드는 같은 레벨 · 폼 방식 · 화면 상태로 만들어 둔 것을 쓴다 (L1 은 2단계 한 파일에서 훅을 가져온다).
 */
import { defaultFormSettings, type FormCtx, formViewParts, makeFormCtx, screenHookOf, sharedUiImports } from '@/entities/api';
import type { Level, OutputFile } from '@/shared/lib/generator';
import { screenPathOf, type StructureId } from '@/shared/config/structure';
import { importSpec } from '@/shared/lib/modulePath';
import type { ComponentInput, ComponentSettings } from '../model/types';
import type { KitKind } from '../model/constants';

const file = (path: string, code: string[]): OutputFile => ({ label: path.split('/').pop()!, path, code: code.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n' });

/** 검색 결과 자리 — 2단계 문맥(이름)으로 만든다 */
export interface SearchResult {
  /** 적용된 조건 식 → JSX 한 줄 */
  jsx: (applied: string) => string;
  /** 파일 끝에 붙일 줄 (조건 → 목록 props 컴포넌트) */
  lines: string[];
  /** 2단계 폼 모델에서 더 가져올 값 · 타입 */
  modelValues: string[];
  modelTypes: string[];
  /** 그 밖의 import (같은 화면 슬라이스의 목록 화면 등) — [이름, 파일 경로] */
  local: [string, string][];
  /** 같은 화면 슬라이스에서 가져올 타입 — [이름, 파일 경로] */
  localTypes?: [string, string][];
}

export interface FormScreenOptions {
  /** 컴포넌트 이름 */
  name: string;
  /** 화면 슬라이스 (FSD widgets/{slice}) — 검색 화면은 목록 화면과 같은 슬라이스 */
  slice: string;
  /** 그리지 않을 입력칸 (화면이 정하는 페이지 · 크기) */
  skip?: string[];
  /** 조건을 넣기 전에도 결과를 그린다 (목록 위 탭 · 정렬이 처음부터 보이게) */
  always?: boolean;
  /** 화면이 더 받는 선택 props */
  props?: { name: string; type: string; doc: string }[];
  result?: (fc: FormCtx) => SearchResult;
}

/** 2단계 문맥 — 3단계 입력의 폼 · 출력 방식 · 레벨 · 구조 */
export const formCtxOf = (input: ComponentInput, level: Level, structure?: StructureId) => makeFormCtx(input.form!, defaultFormSettings(), level, { flavor: input.flavor, store: input.store }, structure);

export function formScreen(input: ComponentInput, settings: ComponentSettings, level: Level, kit: KitKind, structure: StructureId | undefined, o: FormScreenOptions): { file: OutputFile; ctx: FormCtx } {
  const fc = formCtxOf(input, level, structure);
  const n = fc.n;
  const rule = fc.rule;
  const path = screenPathOf(rule, 'view', { f: o.slice, d: fc.spec.domain, name: `${o.name}.tsx` })!;
  const imp = (to: string) => importSpec(rule, path, to);
  const L1 = level === 1;
  const screen = L1 ? null : screenHookOf(fc);
  const result = o.result?.(fc);
  const view = formViewParts(fc, screen?.provider, { kit, name: o.name, skip: o.skip, always: o.always, props: o.props, result: result?.jsx });
  const search = fc.kind === 'search';
  // 2단계 폼 모델 — 검색: 조건 타입 · 요청 인자 변환(결과) · L3+ 조건 → 입력칸 값
  const modelValues = search ? [...(result?.modelValues ?? []), ...(level >= 3 ? [n.toValues] : [])] : [];
  const modelTypes = search ? [...(result?.modelTypes ?? []), ...(L1 ? [n.data] : [])] : [];
  // 같은 파일(FSD 는 같은 공개 API)에서 가져오는 이름은 한 줄로
  const byFrom = new Map<string, { values: string[]; types: string[] }>();
  const add = (to: string, values: string[], types: string[] = []) => {
    const spec = imp(to);
    const cur = byFrom.get(spec) ?? { values: [], types: [] };
    byFrom.set(spec, { values: [...cur.values, ...values], types: [...cur.types, ...types] });
  };
  if (L1) {
    // L1 = 2단계 한 파일 — 폼 훅 · 모델이 그 파일에 있다
    add(fc.files.view, [n.hook, ...modelValues], modelTypes);
  } else {
    add(fc.files.hook, [n.hook]);
    add(fc.files.model, modelValues, modelTypes);
    add(screen!.path, [screen!.provider, n.screen].filter((x): x is string => !!x));
  }
  for (const [name, to] of result?.local ?? []) add(to, [name]);
  for (const [name, to] of result?.localTypes ?? []) add(to, [], [name]);
  const lines = [...byFrom].flatMap(([from, { values, types }]) => {
    const v = [...new Set(values)];
    const all = [...v, ...[...new Set(types)].filter((t) => !v.includes(t)).map((t) => `type ${t}`)];
    return all.length ? [`import { ${all.join(', ')} } from '${from}';`] : [];
  });
  const react = [...new Set(view.react)].sort();
  const code = [
    `'use client';`,
    '',
    ...(react.length ? [`import { ${react.join(', ')} } from 'react';`] : []),
    ...sharedUiImports(view.shared, settings.sharedUiPath),
    ...lines,
    '',
    `// 2단계 상태 · 폼의 ${search ? '검색 조건' : '입력'} 폼(${n.hook}) · ${L1 ? '같은 파일의 모델' : `화면 상태(${n.screen})`}을 그대로 쓴다 — 2단계도 같은 레벨 · 폼 방식${L1 ? '' : ' · 화면 상태'}로 만든다`,
    ...view.body,
    ...(result?.lines.length ? ['', ...result.lines] : []),
  ];
  return { file: file(path, code), ctx: fc };
}
