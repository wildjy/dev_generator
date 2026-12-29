/**
 * 생성 화면 코드의 화면 부품 (공통) — 순수 Tailwind / sharedUI 두 가지. API 테스트 실사용 화면 · 3단계 UI 컴포넌트가 같이 쓴다.
 * 같은 화면 구조(로딩 · 오류 · 빈 화면 · 데이터 · 입력 · 버튼)를 부품만 바꿔 만든다.
 * 클래스 이름은 반드시 통째로 적는다 (Tailwind 가 이 파일에서 클래스를 찾아 앱 CSS 에 넣는다 → 미리보기에서도 같은 모양).
 */
import type { Field } from '../model/shape';
import { CONTROL_HEIGHT } from '@/shared/ui/sharedUI/common/controlSize';
import { cardFields, ind, jsxText } from './respView';

export type UsageFlavor = 'tailwind' | 'sharedui';

/** sharedUI 부품 → 가져올 위치 (sharedUI 경로 뒤) */
export const SHARED_UI_PARTS: Record<string, { from: string; named: boolean }> = {
  Button: { from: 'Button', named: true },
  TextInput: { from: 'Input/TextInput', named: true },
  Spinner: { from: 'Loading', named: true },
  NoData: { from: 'NoData', named: true },
  StatusBadge: { from: 'Badge', named: true },
  Pagination: { from: 'Pagination/Pagination', named: true },
  Tab: { from: 'Tab/Tab', named: false },
  // 입력 화면 (3단계 입력 · 검색 — entities/api/lib/form/view)
  Field: { from: 'Input/Field', named: true },
  TextArea: { from: 'Input/TextArea', named: true },
  Select: { from: 'Input/Select', named: false },
  Radio: { from: 'Input/Radio', named: true },
  CheckBox: { from: 'Input/CheckBox', named: true },
  // 삭제 확인 창
  LayerPopup: { from: 'LayerPopup/LayerPopup', named: false },
  CloseButton: { from: 'Button', named: true },
  // 4단계 페이지 블록 — UI 키트와 상관없이 sharedUI 를 쓴다 (features/page-codegen/lib/blocks)
  Title: { from: 'Title/Title', named: true },
  SubTitle: { from: 'Title/SubTitle', named: true },
  Notice: { from: 'Info/Notice', named: true },
  Accordion: { from: 'Accordion/Accordion', named: false },
  AccordionOne: { from: 'Accordion/AccordionOne', named: false },
  ToggleBox: { from: 'ToggleBox/ToggleBox', named: false },
  SwiperSlider: { from: 'Swiper/SwiperSlider', named: true },
  ToolTip: { from: 'ToolTip/ToolTip', named: true },
  // 모듈 조립 — 조건 칩
  Chip: { from: 'Chip/Chip', named: true },
  ToolTipTexts: { from: 'ToolTip/ToolTipTexts', named: true },
};


export interface Kit {
  flavor: UsageFlavor;
  /** 쓴 sharedUI 부품 (import 를 만든다) */
  used: Set<string>;
  loading(): string;
  /** 안내 문구 (빈 화면 · 조회 전) */
  message(text: string): string;
  /** 조회 오류 + 다시 시도. guide = 오류 번호별 안내(guide 변수)를 쓴다 · back = "목록으로"(onBack) 버튼도 */
  queryError(o?: { back: boolean }): string[];
  /** 상태별 안내 상자 — notice 변수의 tone · text */
  statusNotice(): string[];
  /** Tailwind 안내 상자 색 선언 (sharedUI 는 Notice 가 색을 가져 빈 배열) */
  noticeClassDecl(): string[];
  /** 작은 글자 버튼 (새로 고침 등) */
  textButton(label: string, onClick: string, disabled: string): string[];
  /** 개수 표시 */
  count(jsx: string): string;
  /** 항목 : 값 줄 (카드 안 · 상세) — 표 대신 JSON 을 읽듯 위에서 아래로 */
  detail(fields: Field[], obj: string): string[];
  /** 더 보기 + 마지막 안내 */
  more(): string[];
  /** 입력칸 */
  input(label: string, type: 'number' | 'text', value: string, onChange: string): string[];
  checkbox(label: string, checked: string, onChange: string): string[];
  /** enum 선택 상자 (blank = 비워 둘 수 있음) */
  select(label: string, value: string, options: string[], blank: boolean, onChange: string): string[];
  submit(label: string): string[];
  mutationResult(showData: boolean): string[];
  /** 상태 배지 — tone = 색 식 (blue · gray · amber · red), label = 글자 JSX. Tailwind 는 TONE_CLASS(toneClassDecl)를 쓴다 */
  badge(tone: string, label: string): string;
  /** Tailwind 배지 색 클래스 맵 선언 (sharedUI 는 StatusBadge 가 색을 가져 빈 배열) */
  toneClassDecl(): string[];
  /** 페이지 번호 넘김 — current · total = 1부터 센 식, go(to) = 그 쪽(1부터)으로 옮기는 식 */
  pagination(current: string, total: string, go: (to: string) => string, /** 전체 쪽수를 모름 — 지금 쪽만 적는다 */ open?: boolean): string[];
  /** 탭 줄 — list = { value, label }[] 상수 이름, value = 고른 값 식, set = 바꾸는 함수 이름 */
  tabs(list: string, value: string, set: string): string[];
  /** 정렬 선택 상자 — 인자는 tabs 와 같다. label 을 주면 그 이름의 선택 상자 (줄 안에 그대로 놓임) */
  sortSelect(list: string, value: string, set: string, label?: string): string[];
  /** 행 고르기 체크박스 — aria · checked · onChange 는 식, text 는 옆에 보일 글자 */
  rowCheck(o: { aria: string; checked: string; onChange: string; disabled?: string; text?: string }): string[];
}

/** 선택 상자 글자 → 선택지의 값 (숫자 값도 글자로 오므로 목록에서 찾는다) */
const pickOption = (list: string, set: string) => `(e) => ${set}((${list}.find((o) => String(o.value) === e.target.value) ?? ${list}[0]).value)`;

/** 오류 안내의 버튼 — 다시 시도, 목록으로(돌아갈 곳을 받았을 때만) */
const guideButtons = (button: (label: string, onClick: string) => string[], back: boolean): string[] => [
  "{guide.act === 'retry' && (",
  ...ind(button('다시 시도', '() => refetch()'), 2),
  ')}',
  ...(back ? ["{guide.act === 'back' && onBack && (", ...ind(button('목록으로', 'onBack'), 2), ')}'] : []),
];

export function tailwindKit(): Kit {
  return {
    flavor: 'tailwind',
    used: new Set(),
    loading: () => '<p className="py-10 text-center text-sm text-gray-500">불러오는 중…</p>',
    message: (t) => `<p className="py-10 text-center text-sm text-gray-500">${jsxText(t)}</p>`,
    queryError: (o) => {
      const button = (label: string, onClick: string) => [`<button type="button" className="mt-2 underline" onClick={${onClick}}>`, `  ${label}`, '</button>'];
      return [
        '<div className="rounded-lg border border-red-200 bg-red-100 p-4 text-sm text-red-700">',
        o ? '  <p>{guide.message}</p>' : '  <p>불러오지 못했습니다. ({error.message})</p>',
        ...ind(o ? guideButtons(button, o.back) : button('다시 시도', '() => refetch()'), 2),
        '</div>',
      ];
    },
    statusNotice: () => ['{notice && <p className={`rounded-lg border px-3 py-2 text-sm ${NOTICE_CLASS[notice.tone]}`}>{notice.text}</p>}'],
    noticeClassDecl: () => [
      '/** 안내 상자 색 */',
      'const NOTICE_CLASS = {',
      "  info: 'border-blue-100 bg-blue-50 text-blue-800',",
      "  warn: 'border-amber-200 bg-amber-50 text-amber-700',",
      "  error: 'border-red-200 bg-red-50 text-red-700',",
      '};',
      '',
    ],
    textButton: (label, onClick, disabled) => [
      `<button type="button" className="text-xs text-gray-500 underline disabled:opacity-50" onClick={${onClick}} disabled={${disabled}}>`,
      `  ${label}`,
      '</button>',
    ],
    count: (jsx) => `<span className="text-xs text-gray-500">${jsx}</span>`,
    detail: cardFields,
    more: () => [
      '{hasNextPage ? (',
      '  <button',
      '    type="button"',
      '    className="h-9 self-center rounded-lg border border-gray-300 px-4 text-sm disabled:opacity-50"',
      '    onClick={() => fetchNextPage()}',
      '    disabled={isFetchingNextPage}',
      '  >',
      "    {isFetchingNextPage ? '불러오는 중…' : '더 보기'}",
      '  </button>',
      ') : (',
      '  <p className="text-center text-xs text-gray-500">마지막 페이지입니다.</p>',
      ')}',
    ],
    input: (label, type, value, onChange) => [
      '<label className="flex flex-col gap-1 text-sm">',
      `  <span className="text-gray-500">${jsxText(label)}</span>`,
      `  <input type="${type}" className="h-9 rounded-lg border border-gray-300 px-3" value={${value}} onChange={(e) => ${onChange}} />`,
      '</label>',
    ],
    checkbox: (label, checked, onChange) => [
      '<label className="flex items-center gap-2 text-sm">',
      `  <input type="checkbox" checked={${checked}} onChange={(e) => ${onChange}} />`,
      `  <span>${jsxText(label)}</span>`,
      '</label>',
    ],
    select: (label, value, options, blank, onChange) => [
      '<label className="flex flex-col gap-1 text-sm">',
      `  <span className="text-gray-500">${jsxText(label)}</span>`,
      `  <select className="h-9 rounded-lg border border-gray-300 px-3" value={${value}} onChange={(e) => ${onChange}}>`,
      ...(blank ? ['    <option value="">(선택 안 함)</option>'] : []),
      ...options.map((o) => `    <option value="${o.replace(/"/g, '&quot;')}">${jsxText(o)}</option>`),
      '  </select>',
      '</label>',
    ],
    submit: (label) => [
      '<button type="submit" className="h-9 self-start rounded-lg bg-blue-800 px-5 text-sm text-white disabled:opacity-50" disabled={isPending}>',
      `  {isPending ? '처리 중…' : '${label}'}`,
      '</button>',
    ],
    mutationResult: (showData) => [
      '{isError && <p className="text-sm text-red-700">실패했습니다. ({error.message})</p>}',
      '{isSuccess && <p className="text-sm text-green-700">완료했습니다.</p>}',
      ...(showData ? ['{isSuccess && <pre className="overflow-auto rounded-lg bg-gray-50 p-3 text-xs">{JSON.stringify(data, null, 2)}</pre>}'] : []),
    ],
    badge: (tone, label) => `<span className={\`inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 text-xs \${TONE_CLASS[${tone}]}\`}>${label}</span>`,
    toneClassDecl: () => [
      '/** 배지 색 (Tailwind) — 색 이름 → 클래스 */',
      'export const TONE_CLASS: Record<Tone, string> = {',
      "  blue: 'bg-blue-50 text-blue-800',",
      "  amber: 'bg-amber-50 text-amber-700',",
      "  red: 'bg-red-50 text-red-700',",
      "  gray: 'bg-gray-100 text-gray-500',",
      '};',
    ],
    pagination: (current, total, go, open) => [
      '<nav className="flex items-center justify-center gap-3 text-sm" aria-label="페이지">',
      `  <button type="button" className="h-9 rounded-lg border border-gray-300 px-3 disabled:opacity-50" disabled={${current} <= 1} onClick={() => ${go(`${current} - 1`)}}>`,
      '    이전',
      '  </button>',
      `  <span className="text-gray-500">{${current}}${open ? '쪽' : ` / {${total}}`}</span>`,
      `  <button type="button" className="h-9 rounded-lg border border-gray-300 px-3 disabled:opacity-50" disabled={${current} >= ${total}} onClick={() => ${go(`${current} + 1`)}}>`,
      '    다음',
      '  </button>',
      '</nav>',
    ],
    tabs: (list, value, set) => [
      '<div role="tablist" className="flex overflow-x-auto border-b border-gray-200">',
      `  {${list}.map((t) => (`,
      '    <button',
      '      key={t.label}',
      '      type="button"',
      '      role="tab"',
      `      aria-selected={t.value === ${value}}`,
      `      className={\`h-9 shrink-0 border-b-2 px-4 text-sm \${t.value === ${value} ? 'border-blue-700 font-semibold text-blue-700' : 'border-transparent text-gray-500'}\`}`,
      `      onClick={() => ${set}(t.value)}`,
      '    >',
      '      {t.label}',
      '    </button>',
      '  ))}',
      '</div>',
    ],
    rowCheck: (o) => {
      const box = `<input type="checkbox" className="h-4 w-4 align-middle"${o.text ? '' : ` aria-label=${o.aria.startsWith('"') ? o.aria : `{${o.aria}}`}`} checked={${o.checked}}${o.disabled ? ` disabled={${o.disabled}}` : ''} onChange={${o.onChange}} />`;
      return o.text ? ['<label className="flex items-center gap-2 text-sm">', `  ${box}`, `  ${jsxText(o.text)}`, '</label>'] : [box];
    },
    sortSelect: (list, value, set, label) => [
      `<select aria-label="${label ?? '정렬'}" className="h-9 ${label ? '' : 'self-end '}rounded-lg border border-gray-300 px-3 text-sm" value={String(${value})} onChange={${pickOption(list, set)}}>`,
      `  {${list}.map((o) => (`,
      '    <option key={String(o.value)} value={String(o.value)}>',
      '      {o.label}',
      '    </option>',
      '  ))}',
      '</select>',
    ],
  };
}

export function sharedUiKit(): Kit {
  const used = new Set<string>();
  const use = (n: string) => used.add(n);
  return {
    flavor: 'sharedui',
    used,
    loading: () => (use('Spinner'), '<div className="py-10"><Spinner addClass="w-8 h-8" /></div>'),
    message: (t) => (use('NoData'), `<NoData message="${t.replace(/"/g, '&quot;')}" addClass="py-10" />`),
    queryError: (o) => {
      use('NoData');
      use('Button');
      const button = (label: string, onClick: string) => [`<Button size="sm" mode="tertiary" addClass="mt-3" onClick={${onClick}}>`, `  ${label}`, '</Button>'];
      return [
        // eslint-disable-next-line no-template-curly-in-string
        o ? '<NoData icon="info" message={guide.message} addClass="py-10">' : '<NoData icon="info" message={`불러오지 못했습니다. (${error.message})`} addClass="py-10">',
        ...ind(o ? guideButtons(button, o.back) : button('다시 시도', '() => refetch()'), 2),
        '</NoData>',
      ];
    },
    statusNotice: () => (use('Notice'), ['{notice && <Notice tone={notice.tone}>{notice.text}</Notice>}']),
    noticeClassDecl: () => [],
    // sharedUI Button 은 disabled 를 모양에만 쓰므로 눌림 막기는 onClick 에서
    textButton: (label, onClick, disabled) => (
      use('Button'),
      [`<Button size="xs" mode="quarter" addClass="grow-0" disabled={${disabled}} onClick={${onClick}}>`, `  ${label}`, '</Button>']
    ),
    count: (jsx) => (use('StatusBadge'), `<StatusBadge tone="gray" addClass="self-start">${jsx}</StatusBadge>`),
    // 카드 안 항목 : 값 — sharedUI 에 카드 · 정의 목록 부품이 없어 Tailwind 와 같은 마크업 (TableBase 표는 쓰지 않는다)
    detail: cardFields,
    more: () => (
      use('Button'),
      [
        '{hasNextPage ? (',
        '  <Button',
        '    size="sm"',
        '    mode="tertiary"',
        '    addClass="self-center"',
        '    disabled={isFetchingNextPage}',
        '    onClick={() => {',
        '      if (!isFetchingNextPage) fetchNextPage();',
        '    }}',
        '  >',
        "    {isFetchingNextPage ? '불러오는 중…' : '더 보기'}",
        '  </Button>',
        ') : (',
        '  <p className="text-center text-xs text-gray-500">마지막 페이지입니다.</p>',
        ')}',
      ]
    ),
    input: (label, type, value, onChange) => (
      use('TextInput'),
      [
        '<label className="flex flex-col gap-1 text-sm">',
        `  <span className="text-gray-500">${jsxText(label)}</span>`,
        `  <TextInput size="sm" type="${type}" value={${value}} onChange={(e) => ${onChange}} />`,
        '</label>',
      ]
    ),
    checkbox: (label, checked, onChange) => [
      '<label className="flex items-center gap-2 text-sm">',
      `  <input type="checkbox" checked={${checked}} onChange={(e) => ${onChange}} />`,
      `  <span>${jsxText(label)}</span>`,
      '</label>',
    ],
    select: (label, value, options, blank, onChange) => [
      '<label className="flex flex-col gap-1 text-sm">',
      `  <span className="text-gray-500">${jsxText(label)}</span>`,
      `  <select className="${CONTROL_HEIGHT.sm} rounded md:rounded-lg border border-gray-200 px-2 text-2xs sm:text-xs md:text-base lg:text-sm" value={${value}} onChange={(e) => ${onChange}}>`,
      ...(blank ? ['    <option value="">(선택 안 함)</option>'] : []),
      ...options.map((o) => `    <option value="${o.replace(/"/g, '&quot;')}">${jsxText(o)}</option>`),
      '  </select>',
      '</label>',
    ],
    submit: (label) => (
      use('Button'),
      ['<Button type="submit" size="sm" mode="primary" addClass="self-start" disabled={isPending}>', `  {isPending ? '처리 중…' : '${label}'}`, '</Button>']
    ),
    mutationResult: (showData) => (
      use('StatusBadge'),
      [
        '{isError && (',
        '  <StatusBadge tone="red" size="lg" addClass="self-start">',
        '    실패했습니다. ({error.message})',
        '  </StatusBadge>',
        ')}',
        '{isSuccess && (',
        '  <StatusBadge tone="blue" size="lg" addClass="self-start">',
        '    완료했습니다.',
        '  </StatusBadge>',
        ')}',
        ...(showData ? ['{isSuccess && <pre className="overflow-auto rounded-lg bg-gray-50 p-3 text-xs">{JSON.stringify(data, null, 2)}</pre>}'] : []),
      ]
    ),
    badge: (tone, label) => (use('StatusBadge'), `<StatusBadge tone={${tone}}>${label}</StatusBadge>`),
    toneClassDecl: () => [],
    pagination: (current, total, go) => (use('Pagination'), [`<Pagination currentPage={${current}} totalPages={${total}} onPageChange={(p) => ${go('p')}} />`]),
    tabs: (list, value, set) => (
      use('Tab'),
      [
        `<Tab initTab={${list}.findIndex((t) => t.value === ${value})} modeType="type4">`,
        '  <Tab.List>',
        `    {${list}.map((t) => (`,
        `      <Tab.Button key={t.label} returnIndex={(i) => ${set}(${list}[i].value)}>`,
        '        {t.label}',
        '      </Tab.Button>',
        '    ))}',
        '  </Tab.List>',
        '</Tab>',
      ]
    ),
    rowCheck: (o) => (use('CheckBox'), [`<CheckBox size="sm"${o.text ? ` label=${JSON.stringify(o.text)}` : ` aria-label=${o.aria.startsWith('"') ? o.aria : `{${o.aria}}`}`} checked={${o.checked}}${o.disabled ? ` disabled={${o.disabled}}` : ''} onChange={${o.onChange}} />`]),
    sortSelect: (list, value, set, label) => (
      use('Select'),
      [
        label ? '<div>' : '<div className="self-end">',
        `  <Select size="sm" aria-label="${label ?? '정렬'}" label="${label ?? '정렬'}" options={${list}.map((o) => ({ value: String(o.value), label: o.label }))} value={String(${value})} onChange={${pickOption(list, set)}} />`,
        '</div>',
      ]
    ),
  };
}

export const kitOf = (f: UsageFlavor): Kit => (f === 'sharedui' ? sharedUiKit() : tailwindKit());

/** sharedUI import 문 */
export function sharedUiImports(used: Set<string>, base: string): string[] {
  const root = (base.trim() || '@/shared/ui/sharedUI').replace(/\/+$/, '');
  const byFrom = new Map<string, string[]>();
  for (const n of [...used].sort()) {
    const p = SHARED_UI_PARTS[n];
    byFrom.set(p.from, [...(byFrom.get(p.from) ?? []), n]);
  }
  // named: false = 기본 내보내기 (Select)
  return [...byFrom].map(([from, names]) => {
    const def = names.filter((n) => !SHARED_UI_PARTS[n].named);
    const nm = names.filter((n) => SHARED_UI_PARTS[n].named);
    const spec = [...def, ...(nm.length ? [`{ ${nm.join(', ')} }`] : [])].join(', ');
    return `import ${spec} from '${root}/${from}';`;
  });
}

/* ───────────────────────── 파일 · 이미지 응답 ───────────────────────── */

/**
 * 자동 더 보기 부품 선언 — 목록 끝에 둔 빈 칸이 화면에 들어오면 다음을 부른다.
 * enabled 가 꺼졌다 켜질 때마다 다시 본다 — 받은 뒤에도 끝이 보이면 이어서 부르고, 실패하면 멈춘다 (버튼으로 다시).
 * 필요한 react import: useEffect · useRef
 */
export const autoMoreDecl = (): string[] => [
  '/** 목록 끝 감지 — 화면에 들어오면 다음 페이지를 부른다 */',
  'function AutoMore({ enabled, onReach }: { enabled: boolean; onReach: () => void }) {',
  '  const ref = useRef<HTMLDivElement>(null);',
  '  useEffect(() => {',
  '    const el = ref.current;',
  '    if (!el || !enabled) return;',
  "    // 끝에 닿기 200px 전에 미리 부른다",
  "    const observer = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && onReach(), { rootMargin: '200px' });",
  '    observer.observe(el);',
  '    return () => observer.disconnect();',
  '  }, [enabled, onReach]);',
  '  return <div ref={ref} aria-hidden />;',
  '}',
];
/** 자동 더 보기 놓기 — 다시 조회하는 중에는 부르지 않는다 (겹치면 앞 요청이 취소된다). 실패하면 멈추고 버튼으로 다시 */
export const AUTO_MORE = '<AutoMore enabled={hasNextPage && !isFetching && !isError} onReach={fetchNextPage} />';

/** 파일 · 이미지 보기 부품 이름 — 생성 화면(2단계 · 3단계 · 실사용 예)이 같은 부품을 쓴다 */
export const FILE_VIEW = 'FileView';

/**
 * 파일 · 이미지(Blob) 보기 부품 선언 — 이미지면 <img>, 아니면 형식 · 크기와 내려받기 링크.
 * Blob 은 그대로 src 에 넣을 수 없어 URL.createObjectURL 로 주소를 만들고, 바뀌거나 사라지면 되돌린다(revoke).
 * 필요한 react import: useEffect · useState
 */
export const fileViewDecl = (name = FILE_VIEW, alt = '응답 이미지'): string[] => [
  `/** 파일 · 이미지 응답(Blob) 보기 — 이미지면 그림, 아니면 내려받기 링크 */`,
  `function ${name}({ file, alt = ${JSON.stringify(alt)} }: { file: Blob; alt?: string }) {`,
  "  const [url, setUrl] = useState('');",
  '  useEffect(() => {',
  '    const next = URL.createObjectURL(file);',
  '    setUrl(next);',
  '    return () => URL.revokeObjectURL(next);',
  '  }, [file]);',
  '  if (!url) return null;',
  "  if (file.type.startsWith('image/')) return <img src={url} alt={alt} className=\"max-w-full rounded-lg border border-gray-200\" />;",
  '  return (',
  '    <a href={url} download className="text-sm text-blue-700 underline">',
  "      파일 내려받기 ({file.type || '형식 없음'} · {Math.ceil(file.size / 1024)} KB)",
  '    </a>',
  '  );',
  '}',
];
