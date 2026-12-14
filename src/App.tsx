import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ToastPopup } from '@/sharedUI/ToastPopup/ToastPopup';
import { cn } from '@/sharedUI/common/cn';
import { OutputPanel } from './framework/OutputPanel';
import { downloadText, load, loadRaw, pickTextFile, save } from './framework/io';
import { LOCAL_ICONS } from './framework/iconList';
import { MENU, MENU_ITEMS, type MenuItem } from './framework/menu';
import { GENERATORS } from './framework/registry';
import { SwaggerPage } from './swagger/SwaggerPage';
import { ApiTester } from './tester/ApiTester';
import type { AnyGenerator, GenerateResult, Level } from './framework/types';
import { Field, Input, Modal, Notice, PrimaryButton, Section, SelectBox, StatusBadge, ToolButton } from './framework/ui';

interface Preset {
  name: string;
  savedAt: string;
  input: unknown;
}

type Dialog = null | 'settings' | 'savePreset' | 'presets' | 'reset';

function GeneratorWorkspace({ gen }: { gen: AnyGenerator }) {
  const [input, setInput] = useState(() => load(`${gen.id}:input`, gen.defaultInput()));
  const [settings, setSettings] = useState(() => load(`${gen.id}:settings`, gen.defaultSettings()));
  const [level, setLevel] = useState<Level>(() => loadRaw<Level>(`${gen.id}:level`, 3));
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [presets, setPresets] = useState<Preset[]>(() => loadRaw(`${gen.id}:presets`, []));
  const [dialog, setDialog] = useState<Dialog>(null);
  const [presetName, setPresetName] = useState('');
  const [toast, setToast] = useState('');
  const [toastOn, setToastOn] = useState(false);
  /** 쌓기 목록 (생성기가 generateMany 를 지원할 때) */
  const canStack = !!gen.generateMany && !!gen.itemKey;
  const [stack, setStack] = useState<unknown[]>(() => loadRaw(`${gen.id}:stack`, []));

  useEffect(() => save(`${gen.id}:input`, input), [gen.id, input]);
  useEffect(() => save(`${gen.id}:settings`, settings), [gen.id, settings]);
  useEffect(() => save(`${gen.id}:level`, level), [gen.id, level]);
  useEffect(() => save(`${gen.id}:presets`, presets), [gen.id, presets]);
  useEffect(() => save(`${gen.id}:stack`, stack), [gen.id, stack]);

  const notify = (msg: string) => {
    setToast(msg);
    setToastOn(true);
  };

  // 출력 버튼을 누른 시점의 입력(snapshot)으로 생성 → 레벨/설정 변경 시 즉시 재생성
  //   쌓기 지원 생성기는 쌓인 목록 전체로 생성 (출력할 때마다 목록에 추가/갱신)
  const result: GenerateResult | null = useMemo(() => {
    try {
      if (canStack) return stack.length ? gen.generateMany!(stack, settings, level) : null;
      if (!snapshot) return null;
      return gen.generate(JSON.parse(snapshot), settings, level);
    } catch (e) {
      return { files: [], warnings: [`생성 중 오류: ${(e as Error).message}`] };
    }
  }, [gen, canStack, stack, snapshot, settings, level]);

  const keyOf = (v: unknown) => (gen.itemKey ? gen.itemKey(v) : '');
  const labelOf = (v: unknown) => (gen.itemLabel ? gen.itemLabel(v) : keyOf(v));
  const currentIndex = canStack ? stack.findIndex((it) => keyOf(it) === keyOf(input)) : -1;
  const currentChanged = currentIndex >= 0 && JSON.stringify(stack[currentIndex]) !== JSON.stringify(input);
  const stale = canStack ? currentChanged : snapshot !== null && snapshot !== JSON.stringify(input);

  const generate = () => {
    const errs = gen.validate(input);
    setErrors(errs);
    if (errs.length) return;
    if (!canStack) {
      setSnapshot(JSON.stringify(input));
      return;
    }
    const copy = JSON.parse(JSON.stringify(input));
    if (currentIndex >= 0) {
      setStack(stack.map((it, i) => (i === currentIndex ? copy : it)));
      notify(`목록의 "${labelOf(input)}" 을(를) 갱신했습니다.`);
    } else {
      setStack([...stack, copy]);
      notify(`"${labelOf(input)}" 을(를) 목록에 추가했습니다. (총 ${stack.length + 1}개)`);
    }
  };

  const stackProps = canStack
    ? {
        items: stack.map((it) => ({ key: keyOf(it), label: labelOf(it) })),
        currentIndex,
        currentLabel: labelOf(input),
        onLoad: (i: number) => {
          setInput(JSON.parse(JSON.stringify(stack[i])));
          notify(`"${labelOf(stack[i])}" 을(를) 입력창에 불러왔습니다.`);
        },
        onRemove: (i: number) => {
          notify(`"${labelOf(stack[i])}" 을(를) 목록에서 뺐습니다.`);
          setStack(stack.filter((_, j) => j !== i));
        },
        onClear: () => {
          setStack([]);
          notify('쌓인 목록을 모두 비웠습니다.');
        },
      }
    : undefined;

  // Ctrl+Enter 로 출력
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        generate();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const openSavePreset = () => {
    setPresetName((input as { fnName?: string }).fnName || '');
    setDialog('savePreset');
  };

  const savePreset = () => {
    const name = presetName.trim();
    if (!name) return;
    setPresets([{ name, savedAt: new Date().toLocaleString(), input }, ...presets.filter((p) => p.name !== name)]);
    setDialog(null);
    notify(`프리셋 "${name}" 을(를) 저장했습니다.`);
  };

  const loadPreset = (p: Preset) => {
    setInput({ ...gen.defaultInput(), ...(p.input as object) });
    setDialog(null);
    notify(`프리셋 "${p.name}" 을(를) 불러왔습니다.`);
  };

  const exportAll = () => {
    downloadText(
      `dev-generator-${gen.id}-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify({ generator: gen.id, settings, presets }, null, 2),
      'application/json',
    );
    notify(`설정과 프리셋 ${presets.length}개를 내보냈습니다.`);
  };

  const importAll = async () => {
    const text = await pickTextFile();
    if (!text) return;
    try {
      const data = JSON.parse(text);
      if (data.generator !== gen.id) throw new Error(`다른 생성기의 파일입니다 (${data.generator})`);
      if (data.settings) setSettings({ ...gen.defaultSettings(), ...data.settings });
      const incoming: Preset[] = Array.isArray(data.presets) ? data.presets : [];
      const names = new Set(incoming.map((p) => p.name));
      setPresets([...incoming, ...presets.filter((p) => !names.has(p.name))]);
      notify(`가져오기 완료 — 설정 · 프리셋 ${incoming.length}개`);
    } catch (e) {
      notify(`가져오기 실패: ${(e as Error).message}`);
    }
  };

  const Form = gen.Form;
  const SettingsForm = gen.SettingsForm;

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* 툴바 */}
      <div className="flex flex-wrap items-center gap-2 px-5 py-2.5 bg-white border-b border-grayBlue-200">
        <SelectBox
          value=""
          placeholder="예시 불러오기…"
          addClass="w-[260px] md:w-[260px]"
          options={gen.samples.map((s, i) => ({ value: String(i), label: s.name }))}
          onChange={(i) => {
            const s = gen.samples[Number(i)];
            if (!s) return;
            setInput(s.input());
            notify(`예시 "${s.name}" 을(를) 불러왔습니다.`);
          }}
        />
        <ToolButton onClick={() => setDialog('presets')}>내 프리셋 {presets.length ? `(${presets.length})` : ''}</ToolButton>
        <ToolButton onClick={openSavePreset}>현재 입력 저장</ToolButton>
        <span className="flex-1" />
        <ToolButton onClick={importAll}>가져오기</ToolButton>
        <ToolButton onClick={exportAll}>내보내기</ToolButton>
        <ToolButton onClick={() => setDialog('settings')}>⚙ 프로젝트 설정</ToolButton>
        <ToolButton onClick={() => setDialog('reset')}>초기화</ToolButton>
      </div>

      <div className="split">
        <div className="flex flex-col gap-3 min-w-0">
          <Form value={input} onChange={setInput} settings={settings} />
          <div className="sticky bottom-0 pt-3 pb-1 bg-gradient-to-t from-[#f4f5f7] via-[#f4f5f7] to-transparent flex flex-col gap-2">
            {errors.length > 0 && <Notice tone="error" items={errors} />}
            <PrimaryButton onClick={generate}>
              출력 ▶{canStack && <span className="ml-1.5">{currentIndex >= 0 ? '목록 갱신' : '목록에 추가'}</span>}
              <span className="ml-2 text-2xs font-normal opacity-70">Ctrl + Enter</span>
            </PrimaryButton>
          </div>
        </div>
        <div className="lg:sticky lg:top-[72px] min-w-0">
          <OutputPanel result={result} level={level} onLevel={setLevel} levels={gen.levels} stale={stale} onGenerate={generate} stack={stackProps} />
        </div>
      </div>

      {/* 프로젝트 설정 */}
      <Modal
        open={dialog === 'settings'}
        onClose={() => setDialog(null)}
        title="프로젝트 설정"
        desc="생성 코드에 들어갈 프로젝트 관례입니다. 브라우저에 자동 저장됩니다."
        footer={
          <>
            <ToolButton onClick={() => setSettings(gen.defaultSettings())}>기본값으로</ToolButton>
            <ToolButton mode="primary" onClick={() => setDialog(null)}>
              닫기
            </ToolButton>
          </>
        }
      >
        <SettingsForm value={settings} onChange={setSettings} />
      </Modal>

      {/* 프리셋 저장 */}
      <Modal
        open={dialog === 'savePreset'}
        onClose={() => setDialog(null)}
        title="현재 입력을 프리셋으로 저장"
        desc="같은 이름이 있으면 덮어씁니다."
        width="md:w-[460px]"
        footer={
          <>
            <ToolButton onClick={() => setDialog(null)}>취소</ToolButton>
            <ToolButton mode="primary" disabled={!presetName.trim()} onClick={savePreset}>
              저장
            </ToolButton>
          </>
        }
      >
        <Field label="프리셋 이름">
          <Input
            value={presetName}
            autoFocus
            onChange={(e) => setPresetName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && savePreset()}
            placeholder="예: 상품 목록 조회"
          />
        </Field>
        {presets.some((p) => p.name === presetName.trim()) && (
          <div className="mt-2">
            <Notice tone="warn" items={['같은 이름의 프리셋을 덮어씁니다.']} />
          </div>
        )}
      </Modal>

      {/* 프리셋 목록 */}
      <Modal open={dialog === 'presets'} onClose={() => setDialog(null)} title="내 프리셋" desc="브라우저에 저장된 입력 목록입니다. 내보내기로 파일 백업/공유할 수 있습니다.">
        {presets.length === 0 ? (
          <Notice items={['저장된 프리셋이 없습니다.', '입력 후 툴바의 "현재 입력 저장"을 누르세요.']} />
        ) : (
          <ul className="flex flex-col divide-y divide-grayBlue-200 border border-grayBlue-200 rounded-lg">
            {presets.map((p) => {
              const info = p.input as { method?: string; url?: string };
              return (
                <li key={p.name} className="flex items-center gap-3 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semi text-gray-900 truncate">{p.name}</p>
                    <p className="text-2xs text-gray-400 truncate font-mono">
                      {info.url || '(주소 없음)'} · {p.savedAt}
                    </p>
                  </div>
                  <ToolButton mode="tertiary" onClick={() => loadPreset(p)}>
                    불러오기
                  </ToolButton>
                  <ToolButton
                    addClass="text-red-700 border-gray-300"
                    onClick={() => {
                      setPresets(presets.filter((x) => x.name !== p.name));
                      notify(`프리셋 "${p.name}" 을(를) 삭제했습니다.`);
                    }}
                  >
                    삭제
                  </ToolButton>
                </li>
              );
            })}
          </ul>
        )}
      </Modal>

      {/* 초기화 확인 */}
      <Modal
        open={dialog === 'reset'}
        onClose={() => setDialog(null)}
        title="입력 초기화"
        width="md:w-[420px]"
        footer={
          <>
            <ToolButton onClick={() => setDialog(null)}>취소</ToolButton>
            <ToolButton
              mode="primary"
              onClick={() => {
                setInput(gen.defaultInput());
                setSnapshot(null);
                setErrors([]);
                setDialog(null);
                notify('입력을 초기화했습니다.');
              }}
            >
              초기화
            </ToolButton>
          </>
        }
      >
        <p className="text-sm text-gray-700">입력한 내용과 출력 결과를 모두 비웁니다. 프리셋과 설정은 유지됩니다.</p>
      </Modal>

      <ToastPopup child isActive={toastOn} setToast={setToastOn} addClass="fixed bottom-6 z-[120] text-sm md:text-sm lg:text-sm">
        {toast}
      </ToastPopup>
    </div>
  );
}

/** sharedUI 가 쓰는 로컬 아이콘 목록 */
function IconGallery({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [dark, setDark] = useState(false);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`로컬 아이콘 ${LOCAL_ICONS.length}종`}
      desc="sharedUI 컴포넌트가 쓰는 아이콘입니다. 모두 로컬 SVG(public/icons)라 폐쇄망에서도 표시됩니다."
      width="md:w-[760px]"
      footer={
        <>
          <ToolButton onClick={() => setDark(!dark)}>{dark ? '밝은 배경' : '어두운 배경'}</ToolButton>
          <ToolButton mode="primary" onClick={onClose}>
            닫기
          </ToolButton>
        </>
      }
    >
      <ul className="grid grid-cols-3 md:grid-cols-5 gap-2">
        {LOCAL_ICONS.map((name) => {
          const onDark = dark || /white/.test(name) || name === 'icon_checked.svg' || name === 'icon_checkbox_checked.svg';
          return (
            <li key={name} className="flex flex-col items-center gap-1.5 p-2 border border-grayBlue-200 rounded-lg">
              <span className={cn('w-full h-16 flex items-center justify-center rounded', onDark ? 'bg-[#272727]' : 'bg-grayBlue-50')}>
                <img src={`icons/${name}`} alt={name} className="max-w-[56px] max-h-[40px]" />
              </span>
              <code className="text-[10px] text-gray-500 break-all text-center leading-tight">{name.replace('.svg', '')}</code>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}

/** 아직 생성기가 없는 단계 */
function PlannedPage({ item }: { item: MenuItem }) {
  return (
    <div className="flex-1 px-5 py-6">
      <div className="max-w-[760px] mx-auto flex flex-col gap-3">
        <Section step={item.step} tone="gray" title={item.title} sub="준비 중" desc={item.desc}>
          <Notice
            items={[
              '이 단계의 생성기는 아직 준비 중입니다.',
              '추가 방법: src/generators/<이름> 에 Generator 구현 → framework/registry.ts 등록 → framework/menu.ts 에서 generatorId 연결',
            ]}
          />
        </Section>
      </div>
    </div>
  );
}

const IconSvg = ({ d, className }: { d: string; className?: string }) => (
  <svg viewBox="0 0 24 24" className={cn('w-5 h-5', className)} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);
const ICON_MENU = 'M4 6h16M4 12h16M4 18h16';
const ICON_SUN = 'M12 4V2m0 20v-2m8-8h2M2 12h2m13.66-5.66 1.41-1.41M4.93 19.07l1.41-1.41m11.32 0 1.41 1.41M4.93 4.93l1.41 1.41M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z';
const ICON_MOON = 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z';

/** 우측에서 열리는 메뉴 */
function MenuDrawer({ open, active, onSelect, onClose }: { open: boolean; active: string; onSelect: (m: MenuItem) => void; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  return (
    <div className={cn('fixed inset-0 z-[90] transition-opacity', open ? 'opacity-100' : 'opacity-0 pointer-events-none')} aria-hidden={!open}>
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <nav
        aria-label="메뉴"
        className={cn(
          'absolute top-0 right-0 h-full w-[340px] max-w-[88vw] bg-white shadow-xl flex flex-col transition-transform',
          open ? 'translate-x-0' : 'translate-x-full',
        )}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-grayBlue-200">
          <b className="text-md text-gray-900">메뉴</b>
          <button type="button" onClick={onClose} className="px-2 py-1 rounded text-gray-500 hover:bg-grayBlue-50 text-sm" aria-label="메뉴 닫기">
            닫기 ✕
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-3 flex flex-col gap-5">
          {MENU.map((g) => (
            <div key={g.title}>
              <p className="px-2 text-2xs font-semi text-gray-500">{g.title}</p>
              {g.desc && <p className="px-2 mt-0.5 text-3xs text-gray-400">{g.desc}</p>}
              <ul className="mt-2 flex flex-col gap-1">
                {g.items.map((m) => {
                  const on = m.id === active;
                  return (
                    <li key={m.id}>
                      <button
                        type="button"
                        onClick={() => onSelect(m)}
                        className={cn(
                          'w-full text-left flex items-start gap-3 px-3 py-2.5 rounded-lg border transition-colors',
                          on ? 'border-blue-800 bg-blue-50' : 'border-transparent hover:bg-grayBlue-50',
                        )}
                      >
                        {m.step ? (
                          <span className={cn('mt-0.5 w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-2xs font-bold', on ? 'bg-blue-800 text-white' : 'bg-grayBlue-100 text-gray-600')}>
                            {m.step}
                          </span>
                        ) : (
                          <span className="mt-0.5 w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-2xs bg-grayBlue-100 text-gray-600">⋯</span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className={cn('text-sm', on ? 'font-semi text-blue-800' : 'text-gray-900')}>{m.title}</span>
                            {m.status === 'planned' && (
                              <StatusBadge tone="gray" size="sm">
                                준비 중
                              </StatusBadge>
                            )}
                          </span>
                          <span className="block mt-0.5 text-3xs md:text-2xs text-gray-500">{m.desc}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </nav>
    </div>
  );
}

const headerBtn = 'flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2c3447] text-sm text-[#c9d1e3] hover:border-[#4a5570] hover:text-white';

export default function App() {
  const [active, setActive] = useState(() => loadRaw('menu', MENU_ITEMS[0].id));
  const [menuOpen, setMenuOpen] = useState(false);
  const [iconsOpen, setIconsOpen] = useState(false);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  useEffect(() => save('menu', active), [active]);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    save('theme', dark ? 'dark' : 'light');
  }, [dark]);

  const item = MENU_ITEMS.find((m) => m.id === active && !m.tool) ?? MENU_ITEMS[0];
  const gen = item.generatorId ? GENERATORS.find((g) => g.id === item.generatorId) : undefined;

  const select = (m: MenuItem) => {
    setMenuOpen(false);
    if (m.tool === 'icons') setIconsOpen(true);
    else setActive(m.id);
  };

  // 다른 화면에서 메뉴 이동 요청 (예: 출력 패널의 "테스트" 버튼)
  useEffect(() => {
    const go = (e: Event) => setActive((e as CustomEvent<string>).detail);
    window.addEventListener('dev-generator:navigate', go);
    return () => window.removeEventListener('dev-generator:navigate', go);
  }, []);

  let page: ReactNode;
  if (item.page === 'api-test') page = <ApiTester key="api-test" />;
  else if (item.page === 'swagger') page = <SwaggerPage key="swagger" />;
  else if (gen) page = <GeneratorWorkspace key={gen.id} gen={gen} />;
  else page = <PlannedPage item={item} />;

  return (
    <div className="app min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 flex items-center gap-4 px-5 py-2.5 bg-[#151a26] text-white">
        <div className="flex flex-col">
          <b className="text-md">개발 자동화 프레임</b>
          <span className="text-3xs md:text-2xs text-[#9aa3b5]">오프라인 코드 생성기 · 인터넷 연결 없이 동작</span>
        </div>
        <span className="hidden md:flex items-center gap-2 pl-4 border-l border-[#2c3447] text-sm text-[#c9d1e3]">
          {item.step && <span className="px-1.5 py-0.5 rounded bg-blue-800 text-white text-3xs font-bold">STEP {item.step}</span>}
          <span>{item.title}</span>
          <span className="text-2xs text-[#7d879b]">{item.desc}</span>
        </span>
        <span className="flex-1" />
        <button type="button" className={headerBtn} onClick={() => setDark(!dark)} aria-label={dark ? '라이트 모드로' : '다크 모드로'}>
          <IconSvg d={dark ? ICON_SUN : ICON_MOON} className="w-4 h-4" />
          <span className="hidden sm:inline">{dark ? '라이트' : '다크'}</span>
        </button>
        <button type="button" className={headerBtn} onClick={() => setMenuOpen(true)} aria-expanded={menuOpen}>
          <IconSvg d={ICON_MENU} className="w-4 h-4" />
          메뉴
        </button>
      </header>
      <MenuDrawer open={menuOpen} active={item.id} onSelect={select} onClose={() => setMenuOpen(false)} />
      <IconGallery open={iconsOpen} onClose={() => setIconsOpen(false)} />
      {page}
    </div>
  );
}
