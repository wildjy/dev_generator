import { useEffect, useMemo, useState } from 'react';
import { ToastPopup } from '@/sharedUI/ToastPopup/ToastPopup';
import { cn } from '@/sharedUI/common/cn';
import { OutputPanel } from './framework/OutputPanel';
import { downloadText, load, loadRaw, pickTextFile, save } from './framework/io';
import { LOCAL_ICONS } from './framework/iconList';
import { GENERATORS } from './framework/registry';
import type { AnyGenerator, GenerateResult, Level } from './framework/types';
import { Field, Input, Modal, Notice, PrimaryButton, SelectBox, ToolButton } from './framework/ui';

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

  useEffect(() => save(`${gen.id}:input`, input), [gen.id, input]);
  useEffect(() => save(`${gen.id}:settings`, settings), [gen.id, settings]);
  useEffect(() => save(`${gen.id}:level`, level), [gen.id, level]);
  useEffect(() => save(`${gen.id}:presets`, presets), [gen.id, presets]);

  const notify = (msg: string) => {
    setToast(msg);
    setToastOn(true);
  };

  // 출력 버튼을 누른 시점의 입력(snapshot)으로 생성 → 레벨/설정 변경 시 즉시 재생성
  const result: GenerateResult | null = useMemo(() => {
    if (!snapshot) return null;
    try {
      return gen.generate(JSON.parse(snapshot), settings, level);
    } catch (e) {
      return { files: [], warnings: [`생성 중 오류: ${(e as Error).message}`] };
    }
  }, [gen, snapshot, settings, level]);

  const stale = snapshot !== null && snapshot !== JSON.stringify(input);

  const generate = () => {
    const errs = gen.validate(input);
    setErrors(errs);
    if (errs.length) return;
    setSnapshot(JSON.stringify(input));
  };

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
              출력 ▶ <span className="ml-2 text-2xs font-normal opacity-70">Ctrl + Enter</span>
            </PrimaryButton>
          </div>
        </div>
        <div className="lg:sticky lg:top-[72px] min-w-0">
          <OutputPanel result={result} level={level} onLevel={setLevel} levels={gen.levels} stale={stale} onGenerate={generate} />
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

export default function App() {
  const [genId, setGenId] = useState(() => loadRaw('active', GENERATORS[0].id));
  const [iconsOpen, setIconsOpen] = useState(false);
  const gen = GENERATORS.find((g) => g.id === genId) ?? GENERATORS[0];
  useEffect(() => save('active', gen.id), [gen.id]);

  return (
    <div className="app min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 flex items-center gap-6 px-5 py-2.5 bg-[#151a26] text-white">
        <div className="flex flex-col">
          <b className="text-md">개발 자동화 프레임</b>
          <span className="text-3xs md:text-2xs text-[#9aa3b5]">오프라인 코드 생성기 · 인터넷 연결 없이 동작</span>
        </div>
        <nav className="flex gap-1.5">
          {GENERATORS.map((g) => (
            <button
              key={g.id}
              type="button"
              title={g.description}
              onClick={() => setGenId(g.id)}
              className={cn(
                'px-3 py-1.5 rounded-lg border text-sm transition-colors',
                g.id === gen.id ? 'bg-blue-800 border-blue-800 text-white' : 'border-[#2c3447] text-[#c9d1e3] hover:border-[#4a5570]',
              )}
            >
              {g.name}
            </button>
          ))}
        </nav>
        <span className="flex-1" />
        <button
          type="button"
          onClick={() => setIconsOpen(true)}
          className="px-3 py-1.5 rounded-lg border border-[#2c3447] text-sm text-[#c9d1e3] hover:border-[#4a5570]"
        >
          아이콘 목록
        </button>
      </header>
      <IconGallery open={iconsOpen} onClose={() => setIconsOpen(false)} />
      <GeneratorWorkspace key={gen.id} gen={gen} />
    </div>
  );
}
