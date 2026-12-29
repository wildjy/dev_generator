/**
 * 입력칸이 없는 조회 → 목록 화면 (조건 없음 · 고르기).
 * 폼 모델 · 폼 훅 없이 화면 상태(고른 행)와 1단계 조회 훅을 바로 부르는 목록 화면만 만든다.
 * 응답 구조(1단계 respModel)에서 배열을 찾아 행마다 키 · 라벨 필드를 고른다 — 못 찾으면 응답을 그대로 보여 준다.
 */
import { type Field, ind, inlineQueryOptions, isIdent, objectBlock, screenKey, type Shape } from '@/entities/api';
import type { OutputFile } from '@/shared/lib/generator';
import { type Ctx, gateProps } from './core';
import { storeFiles } from './genStore';

const file = (path: string, code: string[]): OutputFile => ({ label: path.split('/').pop()!, path, code: code.join('\n').replace(/\n{3,}/g, '\n\n') + '\n' });
const prop = (obj: string, key: string, optional = false) => (isIdent(key) ? `${obj}${optional ? '?.' : '.'}${key}` : `${obj}${optional ? '?.' : ''}['${key}']`);

const unNull = (s: Shape): Shape => (s.kind === 'union' ? (s.options.find((o) => o.kind !== 'null') ?? s) : s);

export interface ListInfo {
  /** 행 배열 식 (data 기준) */
  rows: (data: string) => string;
  key: (row: string) => string;
  label: (row: string) => string;
  /** 설명용: 어느 필드를 썼는지 */
  note: string;
  /** 행 하나의 모양 (객체면 카드에 값을 전부 그린다) */
  item: Shape;
  /** 목록과 함께 온 응답 필드 (요약 · 개수 등 — 목록 위에 그린다) */
  others: Field[];
}

/** 응답에서 목록 · 키 · 라벨 고르기 */
export function listInfo(c: Ctx): ListInfo | null {
  const root = c.spec.respModel?.root;
  if (!root || c.spec.respKind !== 'json') return null;
  let arr: Shape | undefined;
  let rows: ListInfo['rows'] = (d) => d;
  let where = '응답';
  let others: Field[] = [];
  const r = unNull(root);
  if (r.kind === 'array') {
    arr = r;
    if (r !== root) rows = (d) => `(${d} ?? [])`;
  }
  else if (r.kind === 'object') {
    const f = r.fields.find((x) => unNull(x.shape).kind === 'array');
    if (f) {
      arr = unNull(f.shape);
      rows = (d) => (f.optional || f.shape.kind === 'union' ? `(${prop(d, f.key, false)} ?? [])` : prop(d, f.key));
      where = `응답의 ${f.key}`;
      others = r.fields.filter((x) => x !== f);
    }
  }
  if (!arr || arr.kind !== 'array') return null;
  const item = unNull(arr.item);
  if (item.kind === 'prim') return { rows, key: (x) => `String(${x})`, label: (x) => `String(${x})`, note: `${where} (값 목록)`, item, others };
  if (item.kind !== 'object') return null;
  const prims = item.fields.filter((f) => unNull(f.shape).kind === 'prim');
  if (!prims.length) return null;
  const find = (...res: RegExp[]) => res.map((re) => prims.find((f) => re.test(f.key))).find(Boolean);
  const keyF = find(/^(id|code|key|value)$/i, /(Id|Code|Key|Cd)$/, /id$/i) ?? prims[0];
  const labelF = find(/^(name|title|label|text)$/i, /(Name|Title|Label|Nm)$/) ?? keyF;
  const val = (x: string, f: typeof keyF) => (f.optional || f.shape.kind === 'union' ? `String(${prop(x, f.key)} ?? '')` : `String(${prop(x, f.key)})`);
  return { rows, key: (x) => val(x, keyF), label: (x) => val(x, labelF), note: `${where} — 키 ${keyF.key} · 라벨 ${labelF.key}`, item, others };
}

const SEL_KEY = (c: Ctx) => `selected:${c.n.camel}`;

/** 목록 JSX (screen: 고른 행 · 고르기 식) */
function listJsx(c: Ctx, info: ListInfo | null, sel: string, choose: string): string[] {
  if (!info)
    return [`  return <pre className="max-h-96 overflow-auto rounded bg-gray-50 p-3 text-xs">{JSON.stringify(query.data, null, 2)}</pre>;`];
  return [
    `  const rows = ${info.rows('query.data')};`,
    `  if (!rows.length) return <p className="text-sm text-gray-500">항목이 없습니다.</p>;`,
    '',
    `  return (`,
    `    <section className="flex flex-col gap-3">`,
    // 목록과 함께 온 값 (요약 · 개수 등) — 응답 값을 빠짐없이 (공통 objectBlock)
    ...ind(objectBlock(info.others, 'query.data', 0), 6),
    `      <ul className="flex flex-col gap-2">`,
    `        {rows.map((row, i) => {`,
    `          const key = ${info.key('row')};`,
    `          const active = ${sel} === key;`,
    `          return (`,
    ...(info.item.kind === 'object'
      ? [
          // 행마다 값 전부(항목 : 값 카드) + 고르기 버튼
          `            <li key={\`\${key}-\${i}\`} className={\`flex flex-col gap-3 rounded-lg border p-3 \${active ? 'border-blue-700 bg-blue-50' : 'border-gray-200 bg-white'}\`}>`,
          `              <button`,
          `                type="button"`,
          `                aria-pressed={active}`,
          `                onClick={() => ${choose}(key)}`,
          `                className={\`self-start rounded border px-3 py-1.5 text-left text-sm \${active ? 'border-blue-700 font-semibold text-blue-700' : 'border-gray-300'}\`}`,
          `              >`,
          `                {active ? '✓ ' : ''}{${info.label('row')}}`,
          `              </button>`,
          ...ind(objectBlock(info.item.fields, 'row', 1), 14),
          `            </li>`,
        ]
      : [
          `            <li key={\`\${key}-\${i}\`}>`,
          `              <button`,
          `                type="button"`,
          `                aria-pressed={active}`,
          `                onClick={() => ${choose}(key)}`,
          `                className={\`w-full rounded border px-3 py-2 text-left text-sm \${active ? 'border-blue-700 bg-blue-50 font-semibold' : 'border-gray-300'}\`}`,
          `              >`,
          `                {${info.label('row')}}`,
          `              </button>`,
          `            </li>`,
        ]),
    `          );`,
    `        })}`,
    `      </ul>`,
    `      <p className="text-sm text-gray-500">고른 항목: {${sel} ?? '없음'}</p>`,
    `    </section>`,
    `  );`,
  ];
}

const status = [
  `  if (query.isPending) return <p className="text-sm text-gray-500">불러오는 중…</p>;`,
  `  if (query.isError) return <p role="alert" className="text-sm text-red-600">{query.error.message}</p>;`,
];

export function generateList(c: Ctx): OutputFile[] {
  const n = c.n;
  const info = listInfo(c);
  const desc = c.input.description || '목록';
  const head = [`/** ${desc} — 조건 없이 불러와 하나 고르기${info ? ` (${info.note})` : ''} */`];
  const L5 = c.level >= 5;
  const g = c.gate;
  const gp = gateProps(c);
  if (c.level === 1) {
    return [
      file(c.files.view, [
        `'use client';`,
        '',
        `import { useQuery } from '@tanstack/react-query';`,
        `import { useState } from 'react';`,
        `import { ${c.spec.fnName} } from '${c.apiFrom(c.files.view)}';`,
        '',
        ...gp.decl,
        ...head,
        `export function ${n.view}(${gp.sig}) {`,
        `  const [selectedKey, setSelectedKey] = useState<string | null>(null);`,
        `  const query = useQuery({ queryKey: ${screenKey(c.spec, [])}, queryFn: () => ${c.spec.fnName}()${g ? `, enabled: !!${g}` : ''}${inlineQueryOptions(c.spec)} });`,
        ...status,
        ...listJsx(c, info, 'selectedKey', 'setSelectedKey'),
        `}`,
      ]),
    ];
  }
  const st = storeFiles(c);
  const inner = st.provider ? `${n.view}Inner` : n.view;
  const body = [
    ...head,
    `${inner === n.view ? 'export ' : ''}function ${inner}(${gp.sig}) {`,
    `  const screen = ${n.screen}();`,
    `  const query = ${c.spec.hookName}(${g});`,
    ...(L5
      ? [
          `  const { select } = screen;`,
          `  // 마지막으로 고른 항목 복원 (처음 한 번, 이 탭의 sessionStorage)`,
          `  useEffect(() => {`,
          `    const saved = window.sessionStorage.getItem(SELECTED_KEY);`,
          `    if (saved) select(saved);`,
          `    // eslint-disable-next-line react-hooks/exhaustive-deps`,
          `  }, []);`,
          `  const choose = (key: string) => {`,
          `    select(key);`,
          `    window.sessionStorage.setItem(SELECTED_KEY, key);`,
          `  };`,
        ]
      : []),
    ...status,
    ...listJsx(c, info, 'screen.selectedKey', L5 ? 'choose' : 'screen.select'),
    `}`,
  ];
  const view = file(c.files.view, [
    `'use client';`,
    '',
    ...(L5 ? [`import { useEffect } from 'react';`] : []),
    `import { ${c.spec.hookName} } from '${c.hookFrom(c.files.view)}';`,
    `import { ${[st.provider, n.screen].filter(Boolean).join(', ')} } from '${c.imp(c.files.view, st.screenPath)}';`,
    '',
    ...(L5 ? [`/** 고른 항목을 이 탭에 보관하는 키 */`, `const SELECTED_KEY = '${SEL_KEY(c)}';`, ''] : []),
    ...gp.decl,
    ...(st.provider
      ? [`/** 화면 — ${st.provider} 로 화면 상태를 감싼다 */`, `export function ${n.view}(${gp.sig}) {`, `  return (`, `    <${st.provider}>`, `      <${inner}${gp.pass} />`, `    </${st.provider}>`, `  );`, `}`, '']
      : []),
    ...body,
  ]);
  return [...st.files, view];
}
