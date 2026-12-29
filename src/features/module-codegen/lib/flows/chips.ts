/**
 * 조건 칩 — 조건을 차례로 골라 결과 목록을 낸다.
 * 결과 목록은 페이지가 그린다 (children 에 고른 값을 넘긴다) — FSD 의 widgets 끼리는 서로 가져올 수 없다.
 * API 에서 오는 선택지는 조건마다 컴포넌트 하나 — 앞 조건을 고른 뒤에만 그려 조건 없이 요청하지 않고,
 * 앞 값이 바뀌면 조회 키도 바뀌어 늦게 온 앞 응답이 새 선택지를 덮지 않는다.
 */
import { accessExpr, type ApiInput, analyzeScreen, isIdent, ind, kitOf, listRowsExpr, lit, pascalCase, propKey } from '@/entities/api';
import { josa } from '@/shared/lib/josa';
import type { ChipStep, ModuleItem } from '../../model/types';
import { mustText, plainFields, queryLine, specOf } from '../api';
import { apiOf } from '../bind';
import { type Ctx, Uses } from '../ctx';
import { addPart, usePart } from '../parts';
import { renderScreen } from '../render';
import { baseName, stateLines } from './common';
import type { Flow } from './index';

const q = lit;
const at = (o: string, k: string) => (isIdent(k) ? `${o}.${k}` : `${o}[${q(k)}]`);
const js = (s: string) => s.replace(/[<>{}]/g, '');

/** 결과 API 의 요청 값 이름 → 타입 */
export const paramType = (c: Ctx, api: ApiInput, name: string): string => {
  const s = specOf(c, api);
  const row = [...s.pathParams, ...s.queryParams, ...s.bodyRows].find((r) => r.name === name);
  if (row) return row.type;
  return s.bodyFields?.find((x) => x.name === name)?.row?.type ?? 'string';
};
/** 고른 것 → 보낼 값 식. list = Option[] 식 */
function valueExpr(type: string, multi: boolean, list: string): string {
  const base = type.replace('[]', '');
  const conv = (x: string) => (base === 'number' ? `Number(${x})` : base === 'boolean' ? `${x} === 'true'` : x);
  if (type.endsWith('[]')) return `${list}.map((o) => ${conv('o.value')})`;
  return multi ? `${list}.map((o) => o.value).join(',')` : conv(`${list}[0].value`);
}
const tsType = (type: string, multi: boolean) => (multi && !type.endsWith('[]') ? 'string' : type);

/** 앞 조건이 바뀌면 비울 뒤 조건 — 건너서 기댄 것까지 */
function dependents(steps: ChipStep[], id: string): ChipStep[] {
  const out = new Set<string>();
  const walk = (x: string) => steps.filter((s) => s.parents.some((p) => p.step === x) && !out.has(s.id)).forEach((s) => (out.add(s.id), walk(s.id)));
  walk(id);
  return steps.filter((s) => out.has(s.id));
}

function code(c: Ctx, m: ModuleItem, api: ApiInput, name: string, path: string): string[] {
  const steps = m.steps ?? [];
  const u = new Uses().react('useState').type('react', 'ReactNode');
  const k = kitOf(c.kit);
  const base = name.replace(/Finder\d*$/, '');
  const T = `${base}Conditions`;
  const of = (id: string) => steps.find((s) => s.id === id)!;
  const button = m.options.run === 'button';
  const must = steps.filter((s) => s.required);
  const anySelect = steps.some((s) => s.look === 'select' && !s.multi);
  const anyChip = steps.some((s) => s.look !== 'select' || s.multi);
  const constName = (s: ChipStep) => `${s.param.replace(/[^A-Za-z0-9]+/g, '_').replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase()}_OPTIONS`;
  const compName = (s: ChipStep) => `${pascalCase(s.param)}Options`;
  const own = steps.filter((s) => !s.api);
  const remote = steps.filter((s) => s.api && c.v.apis[s.api]);
  const linked = own.some((s) => s.options.some((o) => Object.keys(o.when ?? {}).length));
  const type = (s: ChipStep) => paramType(c, api, s.param);

  const choiceAttrs = (s: ChipStep) => [`label=${JSON.stringify(js(s.label))}`, ...(s.multi ? ['multi'] : []), ...(anySelect && anyChip && s.look === 'select' && !s.multi ? ['select'] : []), ...(s.required && s.parents.length ? ['empty="고를 수 있는 것이 없습니다. 앞 조건을 바꿔 주세요."'] : [])].join(' ');

  /* API 에서 오는 선택지 */
  const remoteCode = remote.flatMap((s) => {
    const a2 = c.v.apis[s.api];
    const a = analyzeScreen(a2);
    const fields = plainFields(a);
    const value = fields.find((f) => f.key === s.valueKey)!;
    const label = fields.find((f) => f.key === s.labelKey) ?? value;
    const ps = s.parents.map((p) => ({ param: p.param, type: tsType(paramType(c, a2, p.param), of(p.step).multi) }));
    const line = queryLine(c, u, path, a2, Object.fromEntries(ps.map((p) => [p.param, at('parents', p.param)])));
    return [
      '',
      `/** ${s.label} 선택지 — ${specOf(c, a2).fnName}${ps.length ? '. 앞 조건이 바뀌면 다시 불러온다' : ''} */`,
      `function ${compName(s)}({ ${ps.length ? 'parents, ' : ''}value, onChange }: { ${ps.length ? `parents: { ${ps.map((p) => `${propKey(p.param)}: ${p.type}`).join('; ')} }; ` : ''}value: Option[]; onChange: (next: Option[]) => void }) {`,
      `  ${line}`,
      ...ind(stateLines(k), 2),
      `  const options = ${listRowsExpr(a, 'data!')}.map((row) => ({ value: ${value.shape.kind === 'prim' && value.shape.t === 'string' && !value.nullable ? accessExpr('row', value) : mustText(value)}, label: ${mustText(label)} }));`,
      `  return <Choices ${choiceAttrs(s)} options={options} value={value} onChange={onChange} />;`,
      '}',
    ];
  });

  /* 선택지 한 줄 */
  const chip = c.kit === 'sharedui'
    ? (u.shared.add('Chip'), ['<Chip key={o.value} isActive={on} aria-pressed={on} addClass={`h-11 shrink-0 py-0 md:h-9 md:text-sm ${on ? \'font-semibold\' : \'border-gray-300 text-gray-700\'}`} title={o.label} onClick={() => pick(o, on)} />'])
    : ['<button key={o.value} type="button" aria-pressed={on} className={`h-11 shrink-0 rounded-lg border px-4 text-sm md:h-9 ${on ? \'border-blue-700 bg-blue-50 font-semibold text-blue-700\' : \'border-gray-300 bg-white text-gray-700\'}`} onClick={() => pick(o, on)}>', '  {o.label}', '</button>'];
  if (!anyChip) u.shared.delete('Chip');
  const chips = [
    '<div role="group" aria-label={label} className="scrollbar-thin flex gap-2 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible md:pb-0">',
    '  {options.map((o) => {',
    '    const on = value.some((x) => x.value === o.value);',
    ...(chip.length === 1 ? [`    return ${chip[0]};`] : ['    return (', ...ind(chip, 6), '    );']),
    '  })}',
    '</div>',
  ];
  const selectLines = anySelect ? k.sortSelect('list', "(value[0]?.value ?? '')", 'set', 'XLABELX').map((l) => l.replace(/="XLABELX"/g, '={label}').replace(/lg:w-\S+/g, '')) : [];
  const choices = [
    '',
    '/** 선택지 한 줄 — 모바일에서는 옆으로 넘긴다 */',
    `function Choices({ label, options, value, onChange${anyChip ? ', multi' : ''}${anySelect && anyChip ? ', select' : ''}, empty = '고를 수 있는 것이 없습니다.' }: { label: string; options: Option[]; value: Option[]; onChange: (next: Option[]) => void; multi?: boolean${anySelect && anyChip ? '; select?: boolean' : ''}; empty?: string }) {`,
    '  if (!options.length) return <p className="py-2 text-sm text-gray-500">{empty}</p>;',
    ...(anySelect
      ? [
          ...(anyChip ? ['  if (select) {'] : []),
          ...ind(["const list = [{ value: '', label: '선택' }, ...options];", 'const set = (next: string) => onChange(options.filter((o) => o.value === next));', 'return (', ...ind(selectLines, 2), ');'], anyChip ? 4 : 2),
          ...(anyChip ? ['  }'] : []),
        ]
      : []),
    ...(anyChip ? ['  const pick = (o: Option, on: boolean) => onChange(on ? value.filter((x) => x.value !== o.value) : multi ? [...value, o] : [o]);', '  return (', ...ind(chips, 4), '  );'] : []),
    '}',
  ];
  const parentsReady = (s: ChipStep) => s.parents.map((p) => `${at('picked', of(p.step).param)}.length > 0`).join(' && ');
  const body = steps.flatMap((s, i) => {
    const props = `value={${at('picked', s.param)}} onChange={(next) => pick(${q(s.param)}, next)}`;
    const el = s.api
      ? [`<${compName(s)}${s.parents.length ? ` parents={{ ${s.parents.map((p) => `${propKey(p.param)}: ${valueExpr(paramType(c, c.v.apis[s.api], p.param), of(p.step).multi, at('picked', of(p.step).param))}`).join(', ')} }}` : ''} ${props} />`]
      : [`<Choices ${choiceAttrs(s)} options={${s.options.some((o) => Object.keys(o.when ?? {}).length) ? `${constName(s)}.filter((o) => fits(o, picked))` : constName(s)}} ${props} />`];
    const wait = `<p className="py-2 text-sm text-gray-500">${josa([...new Set(s.parents.map((p) => js(of(p.step).label)))].join(' · '), '을', '를')} 먼저 고르세요.</p>`;
    return [
      '<div className="grid min-w-0 gap-1.5 md:grid-cols-[7rem_minmax(0,1fr)] md:items-center">',
      `  <span className="text-sm font-semibold text-gray-900">${i + 1}. ${js(s.label)}${s.required ? ' *' : ''}</span>`,
      '  <div className="min-w-0">',
      ...ind(s.parents.length ? [`{${parentsReady(s)} ? (`, ...ind(el, 2), ') : (', `  ${wait}`, ')}'] : el, 4),
      '  </div>',
      '</div>',
    ];
  });
  const lines: string[] = [];

  const ready = must.length ? must.map((s) => `${at('picked', s.param)}.length > 0`).join(' && ') : '';
  const result = button ? (['asked ? children(toConditions(asked))']) : ready ? ['ready ? children(toConditions(picked))'] : null;
  const idle = `<p className="rounded-lg border border-dashed border-gray-300 py-10 text-center text-sm text-gray-500">${button ? '조건을 고르고 결과 보기를 누르세요.' : `${josa(must.map((s) => js(s.label)).join(' · '), '을', '를')} 고르면 결과가 나옵니다.`}</p>`;
  const top = c.v.frame.header.on && c.v.frame.header.scroll !== 'static' ? 'top-14' : 'top-0';
  const run = k.flavor === 'sharedui' ? (u.shared.add('Button'), [`<Button size="sm" mode="primary" addClass="w-auto px-4"${ready ? ' disabled={!ready}' : ''} onClick={() => ${ready ? 'ready && ' : ''}setAsked(picked)}>`, '  결과 보기', '</Button>']) : [`<button type="button" className="h-9 rounded bg-blue-700 px-4 text-sm text-white disabled:opacity-50"${ready ? ' disabled={!ready}' : ''} onClick={() => setAsked(picked)}>결과 보기</button>`];
  k.used.forEach((x) => u.shared.add(x));

  lines.push(
    `/** 고른 조건 — 결과 목록에 넘길 값 */`,
    `export interface ${T} {`,
    ...steps.flatMap((s) => [`  /** ${s.label.replace(/\*\//g, '')} */`, `  ${propKey(s.param)}${s.required ? '' : '?'}: ${tsType(type(s), s.multi)};`]),
    '}',
    '',
    'interface Option {',
    '  value: string;',
    '  label: string;',
    ...(linked ? ['  /** 앞 조건이 이 값일 때만 보인다 */', '  when?: Partial<Record<Step, string>>;'] : []),
    '}',
    `type Step = ${steps.map((s) => q(s.param)).join(' | ')};`,
    'type Picked = Record<Step, Option[]>;',
    '',
    `const EMPTY: Picked = { ${steps.map((s) => `${propKey(s.param)}: []`).join(', ')} };`,
    '/** 조건을 바꾸면 비울 뒤 조건 — 그 값에 기댄 것만 */',
    `const RESETS: Record<Step, Step[]> = { ${steps.map((s) => `${propKey(s.param)}: [${dependents(steps, s.id).map((d) => q(d.param)).join(', ')}]`).join(', ')} };`,
    ...own.flatMap((s) => [
      `const ${constName(s)}: Option[] = [`,
      ...s.options.map((o) => {
        const when = Object.entries(o.when ?? {}).filter(([id, v]) => v && steps.some((x) => x.id === id));
        return `  { value: ${q(o.value.trim())}, label: ${q(o.label.trim() || o.value.trim())}${when.length ? `, when: { ${when.map(([id, v]) => `${propKey(of(id).param)}: ${q(v)}`).join(', ')} }` : ''} },`;
      }),
      '];',
    ]),
    ...(linked ? ['', '/** 앞 조건에서 고른 값에 맞는 선택지인지 */', 'const fits = (o: Option, picked: Picked) => Object.entries(o.when ?? {}).every(([step, v]) => picked[step as Step].some((x) => x.value === v));'] : []),
    '',
    `const toConditions = (p: Picked): ${T} => ({`,
    ...steps.map((s) => {
      const list = at('p', s.param);
      const v = valueExpr(type(s), s.multi, list);
      return `  ${propKey(s.param)}: ${s.required ? v : `${list}.length ? ${v} : undefined`},`;
    }),
    '});',
    '',
    `export interface ${name}Props {`,
    '  /** 고른 조건으로 결과를 그린다 */',
    `  children: (conditions: ${T}) => ReactNode;`,
    '}',
    '',
    `/** 조건 ${steps.length}개를 차례로 골라 결과를 낸다 — 앞 조건을 바꾸면 거기에 기댄 뒤 조건만 비운다 */`,
    `export function ${name}({ children }: ${name}Props) {`,
    '  const [picked, setPicked] = useState<Picked>(EMPTY);',
    ...(button ? ['  /** 결과 보기를 누른 조건 */', '  const [asked, setAsked] = useState<Picked | null>(null);'] : []),
    '  const pick = (step: Step, next: Option[]) =>',
    '    setPicked((prev) => {',
    '      const out: Picked = { ...prev, [step]: next };',
    '      for (const s of RESETS[step]) out[s] = [];',
    '      return out;',
    '    });',
    '  const chosen = (Object.keys(EMPTY) as Step[]).flatMap((step) => picked[step].map((o) => ({ step, o })));',
    ...(ready ? [`  const ready = ${ready};`] : []),
    '',
    '  return (',
    '    <div className="flex min-w-0 flex-col gap-4">',
    '      <div className="flex min-w-0 flex-col gap-3 rounded-lg border border-gray-200 p-3 md:p-4">',
    ...ind(body, 8),
    ...(button ? ['        <div className="flex justify-end">', ...ind(run, 10), '        </div>'] : []),
    '      </div>',
    '      {chosen.length > 0 && (',
    `        <div className="sticky ${top} z-10 flex min-w-0 items-center gap-2 bg-white py-2 md:static md:py-0">`,
    '          <ul aria-label="고른 조건" className="scrollbar-thin flex min-w-0 flex-1 gap-2 overflow-x-auto md:flex-wrap">',
    '            {chosen.map(({ step, o }) => (',
    '              <li key={`${step}-${o.value}`} className="shrink-0">',
    '                <button type="button" aria-label={`${o.label} 빼기`} onClick={() => pick(step, picked[step].filter((x) => x.value !== o.value))} className="h-11 rounded-full bg-blue-50 px-3 text-sm text-blue-800 md:h-8">',
    '                  {o.label} <span aria-hidden>✕</span>',
    '                </button>',
    '              </li>',
    '            ))}',
    '          </ul>',
    `          <button type="button" onClick={() => setPicked(EMPTY)} className="h-11 shrink-0 text-sm text-gray-500 underline md:h-8">`,
    '            전체 지우기',
    '          </button>',
    '        </div>',
    '      )}',
    ...(result ? [`      {${result[0]} : ${idle}}`] : ['      {children(toConditions(picked))}']),
    '    </div>',
    '  );',
    '}',
    ...remoteCode,
    ...choices,
  );

  return [`'use client';`, '', ...u.lines(c.sharedUi), '', ...lines];
}

export const chips: Flow = (e, m) => {
  const api = apiOf(e.c.v, m);
  if (!api || !m.steps?.length) return [];
  const part = addPart(e.c, { base: `${baseName(api)}Finder`, domain: api.domain.trim() || 'site', types: ['{N}Props'] }, (name, path) => code(e.c, m, api, name, path));
  return [`<${usePart(e, part)}>`, '  {(conditions) => (', ...ind(renderScreen(e, m, { api, names: m.steps.map((s) => s.param), from: 'conditions' }), 4), '  )}', `</${part.name}>`];
};
