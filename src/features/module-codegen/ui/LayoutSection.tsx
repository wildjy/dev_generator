import { type KeyboardEvent, type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import { type ApiInput } from '@/entities/api';
import { STORAGE_KEY } from '@/shared/config/storage';
import { loadRaw, save } from '@/shared/lib/io';
import { DOC_STACKED_QUERY, useMediaQuery } from '@/shared/lib/useMediaQuery';
import { BottomSheet, ChipChecks, ChipGroup, cn, Field, Input, Notice, type PaneWidths, ResizePanes, RowActions, SelectBox, ToolButton } from '@/shared/ui';
import { appendItem, type Cell, type Drag, nudge, placeArea, placeItem, type Plan, planDrag, setRect, shownRows } from '../lib/canvas';
import { apiChoices } from '../lib/choices';
import { boundsOf, byMobile, gridFrom, PAGE_BOUNDS } from '../lib/grid';
import { withBest } from '../lib/recommend';
import { itemErrors } from '../lib/validate';
import { LAYOUTS } from '../model/defaults';
import { cloneItem, moved, patchPage, toggleLayout } from '../model/edit';
import { minePalette, removeMine } from '../model/mine';
import { isFloating, moduleInfo, PALETTE, type PaletteEntry } from '../model/modules';
import { type Area, COLS, type ModuleInput, type ModuleItem, type Rect, ROWS, type SitePage } from '../model/types';
import { Canvas } from './Canvas';
import { itemLabel } from './itemLabel';
import { ItemSettings } from './ItemSettings';
import { RectFields, RowsField } from './RectFields';
import { StyleFields } from './StyleFields';
import { Check } from './PageSection';

/** 고른 영역의 설정 — 이름 · 종류 · 모바일 순서 */
function AreaSettings({ area: a, onChange, onRemove }: { area: Area; onChange: (n: Area) => void; onRemove: () => void }) {
  const order = byMobile(a.items);
  const setOrder = (list: ModuleItem[]) => onChange({ ...a, items: a.items.map((i) => ({ ...i, mobile: { ...i.mobile, order: list.findIndex((x) => x.id === i.id) + 1 } })) });
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <b className="text-sm">영역</b>
        <RowActions first last name={a.name || '영역'} onRemove={onRemove} removeTitle="영역과 안의 모듈 삭제" />
      </div>
      <Field label="이름" hint="코드의 주석 · 화면 낭독기 이름으로 씁니다">
        <Input value={a.name} onChange={(e) => onChange({ ...a, name: e.target.value })} aria-label="영역 이름" />
      </Field>
      <Field label="종류">
        <ChipGroup options={[{ value: 'section' as const, label: '본문' }, { value: 'aside' as const, label: '옆' }, { value: 'header' as const, label: '머리' }]} value={a.tag} onChange={(tag) => onChange({ ...a, tag })} />
      </Field>
      {a.items.length > 1 && (
        <Field label="모바일에서 쌓는 순서">
          <ol className="flex flex-col gap-1">
            {order.map((m, i) => (
              <li key={m.id} className="flex items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate">
                  {i + 1}. {itemLabel(m).label}
                  {m.mobile?.hide && <span className="text-2xs text-gray-500"> (숨김)</span>}
                </span>
                <RowActions first={i === 0} last={i === order.length - 1} name={itemLabel(m).label} onMove={(d) => setOrder(moved(order, i, d))} />
              </li>
            ))}
          </ol>
        </Field>
      )}
    </div>
  );
}

/** 왼쪽 모듈 목록 · 오른쪽 설정의 처음 너비 (px) */
const PANES: PaneWidths = { left: 180, right: 300 };
/** 아래 창이 차지하는 화면 높이 (max-h-[55dvh] 와 같은 값) */
const SHEET = 0.55;
const GROUPS = [...new Set(PALETTE.map((p) => p.group))];

/** 2단계 — 창에 가득 찬 격자. 영역을 그리고 모듈을 끌어다 놓는다 */
export function LayoutSection({ value: v, page, onPage, onChange, onUndo, onRedo }: { value: ModuleInput; page: SitePage; /** 고칠 페이지 바꾸기 */ onPage: (id: string) => void; /** step = 되돌리기 한 번으로 셀 변경 */ onChange: (n: ModuleInput, step?: boolean) => void; onUndo: (() => void) | null; onRedo: (() => void) | null }) {
  const box = useRef<HTMLDivElement>(null);
  /** 격자를 담아 세로로 넘기는 칸 */
  const scroller = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState('');
  /** 격자 · 설정이 세로로 쌓이는 너비 — 설정이 화면 밖으로 밀리므로 아래 창으로 띄운다 */
  const stacked = useMediaQuery(DOC_STACKED_QUERY);
  const [sheet, setSheet] = useState(false);
  /** 목록을 누르기 시작한 것 (마우스 · 손가락) — click 의 pointerType 은 비어 있는 브라우저가 있다 (Safari) */
  const downBy = useRef('');
  const [plan, setPlan] = useState<Plan | null>(null);
  const [message, setMessage] = useState('');
  const [group, setGroup] = useState(GROUPS[0]);
  /** 끄는 동안 마우스를 따라다니는 이름 (목록에서 끌어올 때) */
  const [carry, setCarry] = useState<{ label: string; x: number; y: number } | null>(null);
  const { areas } = page;
  const latest = useRef({ areas, drop: (_: Area[], _id: string, _new?: PaletteEntry) => {} });
  const unit = page.snap ?? 1;
  const rows = shownRows(page);
  const [zoom, setZoom] = useState(() => loadRaw<number>(STORAGE_KEY.module.zoom, 100));
  const [panes, setPanes] = useState(() => ({ ...PANES, ...loadRaw<Partial<PaneWidths>>(STORAGE_KEY.module.panes, {}) }));
  const putPanes = (n: PaneWidths) => {
    setPanes(n);
    save(STORAGE_KEY.module.panes, n);
  };
  const commit = (next: Area[], apis: Record<string, ApiInput> = {}) => onChange({ ...patchPage(v, page.id, { areas: next }), apis: { ...v.apis, ...apis } }, true);
  /** 놓기 — 새 모듈이면 알맞은 API 까지 채운다 */
  const drop = (next: Area[], id: string, entry?: PaletteEntry) => {
    const made = entry && next.flatMap((a) => a.items).find((i) => i.id === id);
    if (!made) commit(next);
    else {
      const { item: best, apis } = withBest(v, page, made, apiChoices(v.apis));
      commit(next.map((a) => ({ ...a, items: a.items.map((i) => (i.id === id ? best : i)) })), { ...entry.apis, ...apis });
    }
    setPicked(id);
  };
  latest.current = { areas, drop };
  const [mine, setMine] = useState(minePalette);
  const palette = [...PALETTE, ...mine];
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  const cellOf = (e: { clientX: number; clientY: number }, clampIn: boolean): Cell | null => {
    const r = box.current!.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom;
    if (!inside && !clampIn) return null;
    const lim = (n: number, max: number) => Math.min(Math.max(n, 1), max);
    return { x: lim(Math.floor(((e.clientX - r.left) / r.width) * COLS) + 1, COLS), y: lim(Math.floor((e.clientY - r.top) / (r.height / rows)) + 1, rows) };
  };

  /** 끌기 시작 — 손을 떼면 놓고, Esc 로 취소 */
  const drag = (make: (from: Cell) => Drag, e: ReactPointerEvent, entry?: PaletteEntry) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).focus?.({ preventScroll: true });
    stop.current?.();
    const d = make(cellOf(e, true)!);
    const from = { x: e.clientX, y: e.clientY };
    let moving = false;
    let now: Plan | null = null;
    const move = (ev: PointerEvent) => {
      // 조금 흔들린 것은 끌기로 보지 않는다 (누르기)
      if (!moving && Math.hypot(ev.clientX - from.x, ev.clientY - from.y) < 5) return;
      moving = true;
      // 위 · 아래 끝까지 끌면 격자를 넘긴다
      const view = scroller.current!.getBoundingClientRect();
      if (ev.clientX > view.left && ev.clientX < view.right) scroller.current!.scrollTop += ev.clientY > view.bottom - 24 ? 18 : ev.clientY < view.top + 24 ? -18 : 0;
      const cell = cellOf(ev, d.kind !== 'new');
      now = cell && planDrag(latest.current.areas, d, cell, unit);
      setPlan(now);
      if (entry) setCarry({ label: entry.label, x: ev.clientX, y: ev.clientY });
    };
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('keydown', esc);
      stop.current = null;
      setPlan(null);
      setCarry(null);
    };
    const up = () => {
      end();
      setMessage('');
      if (!moving) {
        if (entry) put(entry);
        else setSheet(true);
        return;
      }
      if (now?.areas) latest.current.drop(now.areas, now.id, entry);
      else if (now) setMessage('여기에 놓을 수 없습니다. 밀어낼 자리가 48줄 안에 없거나 이미 있는 영역 위에 그렸습니다.');
      else if (entry) setMessage('모듈은 영역 안에 놓습니다. 먼저 영역을 그려 주세요.');
    };
    const esc = (ev: globalThis.KeyboardEvent) => ev.key === 'Escape' && end();
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', end);
    window.addEventListener('keydown', esc);
    stop.current = end;
  };

  /** 누르기만 했을 때 — 고른 영역의 빈자리에 */
  const put = (entry: PaletteEntry) => {
    const item = entry.make();
    const at = areas.find((a) => a.id === picked || a.items.some((i) => i.id === picked))?.id;
    const next = placeItem(areas, item, entry.size, moduleInfo(item.def).minW, at) ?? appendItem(areas, item, entry.size, at);
    if (!next) return setMessage(areas.length ? '넣을 자리가 없습니다. 48줄이 가득 찼으니 다른 모듈의 크기를 줄여 주세요.' : '먼저 영역을 만들어 주세요. 위의 "영역 추가" 나 시작 틀을 누르면 됩니다.');
    setMessage('');
    drop(next, item.id, entry);
    setSheet(true);
  };
  const remove = (id: string) => {
    commit(areas.filter((a) => a.id !== id).map((a) => ({ ...a, items: a.items.filter((i) => i.id !== id) })));
    setPicked('');
    setSheet(false);
  };
  const ARROW: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const onKey = (e: KeyboardEvent, id: string, minW: number) => {
    if (e.key === 'Enter' || e.key === ' ') {
      setPicked(id);
      setSheet(true);
    }
    else if (e.key === 'Delete' || e.key === 'Backspace') remove(id);
    else if (ARROW[e.key]) {
      const next = nudge(areas, id, ARROW[e.key][0] * unit, ARROW[e.key][1], e.shiftKey, minW);
      if (next) commit(next);
    } else return;
    e.preventDefault();
  };

  const area = areas.find((a) => a.id === picked);
  const owner = areas.find((a) => a.items.some((i) => i.id === picked));
  const item = owner?.items.find((i) => i.id === picked);
  const setArea = (n: Area) => onChange(patchPage(v, page.id, { areas: areas.map((a) => (a.id === n.id ? n : a)) }));
  const errors = useMemo(() => new Set(areas.flatMap((a) => a.items).filter((m) => itemErrors(m, v, page).length).map((m) => m.id)), [areas, v, page]);
  const layouts = LAYOUTS.filter((l) => areas.some((a) => a.layout === l.id)).map((l) => l.id);
  /** 숫자로 적은 자리 — 놓을 수 없으면 이유 */
  const applyRect = (id: string, at: Rect, why: string) => {
    const next = setRect(areas, id, at);
    if (next) commit(next);
    return next ? null : why;
  };
  const auto = gridFrom({ ...page, gridFrom: undefined });
  /** 고른 영역 · 모듈의 설정 — 넓은 화면은 격자 옆, 좁은 화면은 아래에서 올라오는 창 */
  const settings = area ? (
      <div className="flex flex-col gap-3">
        <AreaSettings area={area} onChange={setArea} onRemove={() => remove(area.id)} />
        <RectFields key={JSON.stringify(area.at)} at={area.at} bounds={PAGE_BOUNDS} onApply={(at) => applyRect(area.id, at, '안의 모듈보다 작거나, 격자를 벗어나거나, 다른 영역을 밀어낼 자리가 없습니다.')} />
      </div>
    ) : item && owner ? (
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <b className="text-sm">{itemLabel(item).label}</b>
          <RowActions first last name={itemLabel(item).label} onRemove={() => remove(item.id)}>
            <ToolButton
              mode="tertiary"
              onClick={() => {
                const copy = cloneItem(item);
                const next = placeItem(areas, copy, item.at, itemLabel(item).minW, owner.id);
                if (next) {
                  commit(next);
                  setPicked(copy.id);
                } else setMessage('복사할 자리가 없습니다.');
              }}
            >
              복사
            </ToolButton>
          </RowActions>
        </div>
        <RectFields key={JSON.stringify(item.at)} at={item.at} bounds={{ ...boundsOf(owner), rows: ROWS }} onApply={(at) => applyRect(item.id, at, '영역의 너비를 벗어나거나, 다른 모듈을 밀어낼 자리가 48줄 안에 없습니다.')} />
        {itemErrors(item, v, page).length > 0 && <Notice tone="warn" items={itemErrors(item, v, page)} />}
        <ItemSettings key={item.id} item={item} value={v} page={page} onChange={onChange} onMine={() => setMine(minePalette())} />
        {!isFloating(item) && <StyleFields item={item} onChange={(style) => setArea({ ...owner, items: owner.items.map((i) => (i.id === item.id ? { ...i, style } : i)) })} />}
        <Check label="모바일에서 숨기기" checked={!!item.mobile?.hide} onChange={(hide) => setArea({ ...owner, items: owner.items.map((i) => (i.id === item.id ? { ...i, mobile: { ...i.mobile, hide } } : i)) })} />
      </div>
    ) : null;
  const sheetOpen = stacked && sheet && !!settings;
  // 고른 것이 창에 가리지 않게 — 격자 안에서 보이게 한 뒤, 창 바로 위까지 페이지를 옮긴다
  useEffect(() => {
    const el = sheetOpen && box.current?.querySelector<HTMLElement>(`[data-item="${picked}"], [data-area="${picked}"]`);
    if (!el) return;
    scroller.current!.scrollTop = el.offsetTop - 8;
    const r = el.getBoundingClientRect();
    window.scrollBy({ top: Math.min(r.bottom, r.top + 160) + 12 - window.innerHeight * (1 - SHEET), behavior: 'smooth' });
  }, [sheetOpen, picked]);

  return (
    <div className={cn('flex flex-col gap-3 rounded-xl border border-grayBlue-200 bg-white p-3 lg:h-full lg:min-h-0', sheetOpen && 'pb-[55dvh]')}>
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-full md:w-44">
          <SelectBox name="고칠 페이지" value={page.id} options={v.pages.map((p) => ({ value: p.id, label: `${p.title.trim() || '제목 없음'} (${p.url})` }))} onChange={onPage} />
        </div>
        {/* 고르는 것(시작 틀) | 하는 것(영역 추가 · 초기화) | 되돌리기 — 세로 줄로 나눈다 */}
        <div className="flex min-w-0 max-w-full items-center gap-2 md:border-r md:border-grayBlue-400 md:pr-3">
          <span className="shrink-0 text-2xs text-gray-500">시작 틀 (여러 개)</span>
          <div className="min-w-0">
            <ChipChecks
              label="시작 틀"
              options={LAYOUTS.map((l) => ({ value: l.id, label: l.label }))}
              values={layouts}
              onChange={(next) => {
                const id = LAYOUTS.find((l) => next.includes(l.id) !== layouts.includes(l.id))!.id;
                const done = toggleLayout(areas, id);
                if ('why' in done) return setMessage(done.why);
                setMessage('');
                setPicked('');
                commit(done.areas);
              }}
            />
          </div>
        </div>
        <ToolButton
          mode="tertiary"
          onClick={() => {
            const next = placeArea(areas);
            if (next) {
              setMessage('');
              commit(next);
              setPicked(next[next.length - 1].id);
            } else setMessage('영역을 더 넣을 자리가 없습니다.');
          }}
        >
          + 영역 추가
        </ToolButton>
        <ToolButton
          tone="danger"
          disabled={!areas.length}
          onClick={() => {
            commit([]);
            setPicked('');
            setMessage('이 페이지의 영역과 모듈을 모두 비웠습니다. "되돌리기" 를 누르면 돌아옵니다.');
          }}
        >
          레이아웃 초기화
        </ToolButton>
        <ToolButton addClass="md:ml-auto" disabled={!onUndo} onClick={() => onUndo?.()}>
          되돌리기
        </ToolButton>
        <ToolButton disabled={!onRedo} onClick={() => onRedo?.()}>
          다시
        </ToolButton>
      </div>
      <div className="grid grid-cols-2 items-center gap-2 md:flex md:flex-wrap">
        <div className="w-full md:w-44">
          <SelectBox
            name="끌 때 맞추는 칸"
            value={String(unit)}
            options={[
              { value: '1', label: '격자: 48칸 (세밀)' },
              { value: '2', label: '격자: 24칸' },
              { value: '4', label: '격자: 12칸 (크게)' },
            ]}
            onChange={(x) => onChange(patchPage(v, page.id, { snap: x === '1' ? undefined : (Number(x) as 2 | 4) }))}
          />
        </div>
        <div className="w-full md:w-40">
          <SelectBox
            name="격자 보기 크기"
            value={String(zoom)}
            options={[100, 75, 50].map((n) => ({ value: String(n), label: `격자 크기: ${n}%` }))}
            onChange={(x) => {
              setZoom(Number(x));
              save(STORAGE_KEY.module.zoom, Number(x));
            }}
          />
        </div>
        <RowsField key={rows} rows={rows} auto={page.rows === undefined} onChange={(n) => onChange(patchPage(v, page.id, { rows: n }))} />
        <div className="w-full md:w-28">
          <SelectBox<'sm' | 'md' | 'lg'>
            name="모듈 사이 간격"
            value={page.gap ?? 'md'}
            options={[
              { value: 'sm', label: '간격: 좁게' },
              { value: 'md', label: '간격: 보통' },
              { value: 'lg', label: '간격: 넓게' },
            ]}
            onChange={(g) => onChange(patchPage(v, page.id, { gap: g === 'md' ? undefined : g }))}
          />
        </div>
        <div className="col-span-2 w-full md:w-52">
          <SelectBox<'auto' | 'md' | 'lg'>
            name="격자를 시작하는 너비"
            value={page.gridFrom ?? 'auto'}
            options={[
              { value: 'auto', label: `격자 시작: 자동 (${auto === 'md' ? '태블릿' : 'PC'}부터)` },
              { value: 'md', label: '격자 시작: 태블릿 768px 부터' },
              { value: 'lg', label: '격자 시작: PC 1024px 부터' },
            ]}
            onChange={(g) => onChange(patchPage(v, page.id, { gridFrom: g === 'auto' ? undefined : g }))}
          />
        </div>
        <ToolButton addClass="hidden lg:ml-auto lg:inline-flex" title="모듈 목록 · 격자 · 설정 칸을 처음 너비로 (놓은 모듈은 그대로)" disabled={panes.left === PANES.left && panes.right === PANES.right} onClick={() => putPanes(PANES)}>
          칸 너비 초기화
        </ToolButton>
      </div>
      {/* 안내는 격자 위에 겹친다 — 위에 끼워 넣으면 격자가 밀려 다음에 놓을 자리가 어긋난다 */}
      <ResizePanes
        value={panes}
        basic={PANES}
        limits={{ left: [140, 360], right: [240, 640] }}
        labels={{ left: '모듈 목록 너비', right: '설정 너비' }}
        onChange={putPanes}
        left={
          <div className="flex min-w-0 flex-col gap-2 lg:min-h-0">
            {GROUPS.length > 1 && <ChipGroup options={GROUPS.map((g) => ({ value: g, label: g }))} value={group} onChange={setGroup} />}
            <ul className="scrollbar-thin flex gap-2 overflow-x-auto pb-1 lg:min-h-0 lg:flex-1 lg:flex-col lg:overflow-y-auto">
              {palette.filter((p) => p.group === group).map((p) => (
                <li key={p.key} className="relative shrink-0">
                  <button
                    type="button"
                    data-palette={p.key}
                    title={`${p.hint} — 끌어다 놓거나 눌러서 넣기`}
                    onPointerDown={(e) => {
                      downBy.current = e.pointerType;
                      if (e.button === 0 && e.pointerType !== 'touch') drag(() => ({ kind: 'new', item: p.make(), size: p.size, minW: moduleInfo(p.make().def).minW }), e, p);
                    }}
                    // 마우스는 위에서 처리한다 — 키보드 · 손가락만
                    onClick={(e) => (e.detail === 0 || downBy.current === 'touch') && put(p)}
                    className="flex min-h-11 w-32 cursor-grab flex-col justify-center rounded-lg border border-grayBlue-200 bg-white px-2.5 py-1.5 text-left hover:border-blue-800 lg:w-full"
                  >
                    <b className="text-xs text-gray-900">{p.label}</b>
                    <span className="text-3xs text-gray-500">{p.hint}</span>
                  </button>
                  {p.apis && (
                    <button
                      type="button"
                      aria-label={`내 모듈 "${p.label}" 지우기`}
                      title="내 모듈에서 지우기 (이미 놓은 것은 그대로)"
                      onClick={() => {
                        removeMine(p.key);
                        setMine(minePalette());
                      }}
                      className="absolute right-0.5 top-0.5 flex h-6 w-6 items-center justify-center rounded text-sm text-gray-500 hover:bg-gray-100 hover:text-red-600"
                    >
                      ×
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        }
        center={
          <div className="relative flex min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border-2 border-blue-300">
            <div ref={scroller} className="scrollbar-thin max-h-[70dvh] overflow-y-auto bg-grayBlue-300 lg:max-h-none lg:min-h-0 lg:flex-1">
              <Canvas boxRef={box} areas={plan?.areas ?? areas} picked={picked} plan={plan} errors={errors} unit={unit} rows={rows} zoom={zoom / 100} onDrag={drag} onPick={setPicked} onKey={onKey} onRemove={remove} />
            </div>
            {/* 좁은 화면은 격자 끝이 화면 밖이라 화면 아래에 붙인다 (아래 창보다 위) */}
            <div role="status" className="pointer-events-none fixed inset-x-3 bottom-3 z-[110] lg:absolute lg:inset-x-2 lg:bottom-2 lg:z-30">
              {message && <Notice tone="warn" items={[message]} />}
            </div>
          </div>
        }
        right={
            stacked ? (
            <p className="text-sm text-gray-500">영역이나 모듈을 누르면 설정이 화면 아래에서 올라옵니다.</p>
          ) : (
            <div className="scrollbar-thin relative min-w-0 overflow-y-auto overflow-x-hidden rounded-lg border border-grayBlue-200 p-3">
              {settings ?? <p className="text-sm text-gray-500">영역이나 모듈을 누르면 설정이 여기에 나옵니다. 화살표로 옮기고 Shift + 화살표로 크기를 바꿀 수 있습니다.</p>}
            </div>
          )
        }
      />
      {stacked && (
        <BottomSheet isOpen={sheetOpen} OpenEvent={() => setSheet(false)} dimm={false} role="region" aria-label="고른 모듈 · 영역 설정" addClass="max-h-[55dvh] w-full p-4 shadow-[0_-8px_24px_rgba(15,23,42,0.18)] md:p-4">
          <BottomSheet.Body>{settings}</BottomSheet.Body>
        </BottomSheet>
      )}
      {carry && (
        <div className="pointer-events-none fixed z-[130] rounded-lg bg-blue-800 px-2.5 py-1 text-xs font-semi text-white shadow-lg" style={{ left: carry.x + 10, top: carry.y + 10 }}>
          {carry.label}
        </div>
      )}
    </div>
  );
}
