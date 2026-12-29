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
  /** 고른 조건을 주소에 담는다 — 새로 고침 · 뒤로 가기 · 공유에도 같은 결과 */
  const url = m.options.url === true;
  if (url) u.react('Suspense', 'useEffect', 'useRef').add('next/navigation', 'usePathname', 'useRouter', 'useSearchParams');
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
      `function ${compName(s)}({ ${ps.length ? 'parents, ' : ''}value, onChange${url ? ', onLabel' : ''} }: { ${ps.length ? `parents: { ${ps.map((p) => `${propKey(p.param)}: ${p.type}`).join('; ')} }; ` : ''}value: Option[]; onChange: (next: Option[]) => void${url ? '; onLabel: (next: Option[]) => void' : ''} }) {`,
      `  ${line}`,
      ...ind(stateLines(k), 2),
      `  const options = ${listRowsExpr(a, 'data!')}.map((row) => ({ value: ${value.shape.kind === 'prim' && value.shape.t === 'string' && !value.nullable ? accessExpr('row', value) : mustText(value)}, label: ${mustText(label)}${url ? ` || ${mustText(value)}` : ''} }));`,
      `  return <Choices ${choiceAttrs(s)} options={options} value={value} onChange={onChange}${url ? ' onLabel={onLabel}' : ''} />;`,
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
    `function Choices({ label, options, value, onChange${url ? ', onLabel' : ''}${anyChip ? ', multi' : ''}${anySelect && anyChip ? ', select' : ''}, empty = '고를 수 있는 것이 없습니다.' }: { label: string; options: Option[]; value: Option[]; onChange: (next: Option[]) => void${url ? '; onLabel: (next: Option[]) => void' : ''}; multi?: boolean${anySelect && anyChip ? '; select?: boolean' : ''}; empty?: string }) {`,
    ...(url
      ? [
          '  // 주소에서 온 조건은 값만 있다 — 선택지가 오면 글자를 채우고, 선택지에 없는 값은 뺀다',
          '  useEffect(() => {',
          '    const known = value.flatMap((v) => options.find((o) => o.value === v.value) ?? []);',
          '    if (known.length !== value.length) onChange(known);',
          '    else if (known.some((o, i) => o.label !== value[i].label)) onLabel(known);',
          '  });',
        ]
      : []),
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
    const props = `value={${at('picked', s.param)}} onChange={(next) => pick(${q(s.param)}, next)}${url ? ` onLabel={(next) => setPicked((prev) => ({ ...prev, ${propKey(s.param)}: next }))}` : ''}`;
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
  const wait = '<p className="py-10 text-center text-sm text-gray-500">조건을 불러오는 중…</p>';
  const result = button ? [`${url ? 'shown' : 'asked'} ? children(toConditions(${url ? 'shown' : 'asked'}))`] : ready ? ['ready ? children(toConditions(picked))'] : null;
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
    ...(url
      ? [
          `export function ${name}(props: ${name}Props) {`,
          '  return (',
          '    <Suspense fallback={null}>',
          `      <${name}Inner {...props} />`,
          '    </Suspense>',
          '  );',
          '}',
          '',
          ...(steps.some((s) => s.multi) ? ['/** 여러 개 고르는 조건 */', `const MULTI: Step[] = [${steps.filter((s) => s.multi).map((s) => q(s.param)).join(', ')}];`] : []),
          '/** 주소에 담긴 조건 — 글자는 선택지가 온 뒤에 채운다. 앞 조건이 없는 뒤 조건은 버린다 */',
          'const fromUrl = (search: { getAll: (name: string) => string[] } | null): Picked => {',
          '  const out: Picked = { ...EMPTY };',
          '  for (const step of Object.keys(EMPTY) as Step[]) {',
          '    const values = [...new Set(search?.getAll(step) ?? [])];',
          `    out[step] = ${steps.every((s) => s.multi) ? 'values' : steps.some((s) => s.multi) ? '(MULTI.includes(step) ? values : values.slice(0, 1))' : 'values.slice(0, 1)'}.map((value) => ({ value, label: '' }));`,
          '  }',
          '  for (const step of Object.keys(EMPTY) as Step[]) if (!out[step].length) for (const s of RESETS[step]) out[s] = [];',
          '  return out;',
          '};',
          '/** 고른 값만 — 주소와 화면이 같은지 견줄 때 */',
          'const textOf = (p: Picked) => JSON.stringify((Object.keys(EMPTY) as Step[]).map((step) => p[step].map((o) => o.value)));',
          '',
          '/** 조건은 화면이 들고, 바뀔 때마다 주소에 적는다. useSearchParams 를 쓰므로 Suspense 경계 안에서 그린다 */',
          `function ${name}Inner({ children }: ${name}Props) {`,
          '  const search = useSearchParams();',
          '  const pathname = usePathname();',
          '  const router = useRouter();',
          '  const [picked, setPicked] = useState<Picked>(() => fromUrl(search));',
          ...(button ? ["  /** 결과 보기를 누른 조건 — 'url' 이면 주소로 열린 조건 그대로 */", "  const [asked, setAsked] = useState<Picked | 'url' | null>(() => (Object.values(fromUrl(search)).some((x) => x.length) ? 'url' : null));"] : []),
          '  /** 이 화면이 주소에 적은 조건들 — 맨 앞이 지금 주소의 것 */',
          '  const written = useRef([textOf(picked)]);',
          '  // 메뉴 · 뒤로 가기로 주소가 바뀌면 화면도 따라간다 (직접 적은 주소는 건너뛴다)',
          '  useEffect(() => {',
          '    const next = fromUrl(search);',
          '    const at = written.current.indexOf(textOf(next));',
          '    written.current = at < 0 ? [textOf(next)] : written.current.slice(at);',
          '    if (at >= 0) return;',
          '    setPicked(next);',
          ...(button ? ["    setAsked(Object.values(next).some((x) => x.length) ? 'url' : null);"] : []),
          '  }, [search]);',
          '  const save = (next: Picked) => {',
          '    if (textOf(next) !== written.current[written.current.length - 1]) written.current.push(textOf(next));',
          ...(button ? ["    if (asked === 'url') setAsked(picked);"] : []),
          '    setPicked(next);',
          "    const q = new URLSearchParams(search?.toString() ?? '');",
          '    for (const step of Object.keys(EMPTY) as Step[]) {',
          '      q.delete(step);',
          '      for (const o of next[step]) q.append(step, o.value);',
          '    }',
          '    const text = q.toString();',
          '    router.replace(`${pathname}${text && `?${text}`}`, { scroll: false });',
          '  };',
          '  const pick = (step: Step, next: Option[]) => {',
          '    const out: Picked = { ...picked, [step]: next };',
          '    for (const s of RESETS[step]) out[s] = [];',
          '    save(out);',
          '  };',
        ]
      : [
          `export function ${name}({ children }: ${name}Props) {`,
          '  const [picked, setPicked] = useState<Picked>(EMPTY);',
          ...(button ? ['  /** 결과 보기를 누른 조건 */', '  const [asked, setAsked] = useState<Picked | null>(null);'] : []),
          '  const pick = (step: Step, next: Option[]) =>',
          '    setPicked((prev) => {',
          '      const out: Picked = { ...prev, [step]: next };',
          '      for (const s of RESETS[step]) out[s] = [];',
          '      return out;',
          '    });',
        ]),
    '  const chosen = (Object.keys(EMPTY) as Step[]).flatMap((step) => picked[step].map((o) => ({ step, o })));',
    ...(ready ? [`  const ready = ${ready};`] : []),
    ...(url ? ['  /** 주소에서 온 조건이 진짜 선택지인지 다 확인됐는지 */', "  const settled = chosen.every(({ o }) => o.label !== '');", ...(button ? [`  const shown = asked === 'url' ? (settled${ready ? ' && ready' : ''} ? picked : null) : asked;`] : [])] : []),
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
    `            {chosen${url ? ".filter(({ o }) => o.label !== '')" : ''}.map(({ step, o }) => (`,
    '              <li key={`${step}-${o.value}`} className="shrink-0">',
    '                <button type="button" aria-label={`${o.label} 빼기`} onClick={() => pick(step, picked[step].filter((x) => x.value !== o.value))} className="h-11 rounded-full bg-blue-50 px-3 text-sm text-blue-800 md:h-8">',
    '                  {o.label} <span aria-hidden>✕</span>',
    '                </button>',
    '              </li>',
    '            ))}',
    '          </ul>',
    `          <button type="button" onClick={() => ${url ? 'save' : 'setPicked'}(EMPTY)} className="h-11 shrink-0 text-sm text-gray-500 underline md:h-8">`,
    '            전체 지우기',
    '          </button>',
    '        </div>',
    '      )}',
    ...(result ? [`      {${url ? `!settled ? ${wait} : ` : ''}${result[0]} : ${idle}}`] : [url ? `      {settled ? children(toConditions(picked)) : ${wait}}` : '      {children(toConditions(picked))}']),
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
