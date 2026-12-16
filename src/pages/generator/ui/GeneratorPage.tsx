import type { AnyGenerator } from '@/shared/lib/generator';
import { Field, Input, Modal, Notice, PageToolbar, PrimaryButton, SelectBox, ToolButton } from '@/shared/ui';
import { ToastPopup } from '@/shared/ui/sharedUI/ToastPopup/ToastPopup';
import { OutputPanel } from '@/widgets/output-panel';
import { useGeneratorWorkspace } from '../model/useGeneratorWorkspace';

/**
 * 생성기 작업 화면 — 툴바(예시 · 프리셋 · 가져오기/내보내기 · 설정 · 초기화) + 입력 폼 + 출력 패널.
 * 어떤 생성기(Generator 플러그인)든 같은 화면으로 돌린다.
 */
/** 예시 목록 — 쌓인 API 가 필요로 하는 예시는 ⚠ 표시로 맨 위에 (함수명이 같으면) */
function sampleOptions(samples: AnyGenerator['samples'], needs: { name: string; required: boolean }[]) {
  const opts = samples.map((s, i) => {
    const input = s.input() as { fnName?: string };
    const need = needs.find((n) => n.name === input.fnName);
    return { value: String(i), label: need ? `${need.required ? '⚠ 필요' : '⚠ 권장'} · ${s.name}` : s.name, rank: need ? (need.required ? 0 : 1) : 2 };
  });
  return opts.sort((a, b) => a.rank - b.rank).map(({ value, label }) => ({ value, label }));
}

export function GeneratorPage({ gen }: { gen: AnyGenerator }) {
  const { focusResult, generatedInput, stackCount, resetAll, input, setInput, settings, setSettings, level, setLevel, variants, setVariant, setSnapshot, errors, setErrors, presets, setPresets, dialog, setDialog, presetName, setPresetName, toast, toastOn, setToastOn, canStack, notify, result, currentIndex, stale, generate, stackProps, openSavePreset, savePreset, loadPreset, exportAll, importAll, Form, SettingsForm } = useGeneratorWorkspace(gen);

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* 툴바 — 스크롤해도 헤더 아래에 붙어 있다 */}
      <PageToolbar>
        <SelectBox
          value=""
          placeholder="예시 불러오기…"
          addClass="w-[260px] md:w-[260px]"
          options={sampleOptions(gen.samples, stackProps?.needs ?? [])}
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
      </PageToolbar>

      <div className="split">
        <div className="flex flex-col gap-3 min-w-0">
          <Form value={input} onChange={setInput} settings={settings} onSettingsChange={setSettings} />
          <div className="sticky bottom-0 pt-3 pb-1 bg-gradient-to-t from-[#f4f5f7] via-[#f4f5f7] to-transparent flex flex-col gap-2">
            {errors.length > 0 && <Notice tone="error" items={errors} />}
            <PrimaryButton onClick={generate}>
              출력 ▶{canStack && <span className="ml-1.5">{currentIndex >= 0 ? '목록 갱신' : '목록에 추가'}</span>}
              <span className="ml-2 text-2xs font-normal opacity-70">Ctrl + Enter</span>
            </PrimaryButton>
          </div>
        </div>
        <div className="lg:sticky lg:top-[calc(var(--app-header-h,59px)+var(--page-toolbar-h,0px)+16px)] min-w-0">
          <OutputPanel result={result} level={level} onLevel={setLevel} levels={gen.levels} variantGroups={gen.variants} variants={variants} onVariant={setVariant} emptyGuide={gen.emptyGuide} stale={stale} onGenerate={generate} stack={stackProps} focusResult={focusResult}
            filesAside={gen.FilesAside ? <gen.FilesAside settings={settings} onSettingsChange={setSettings} /> : undefined}
            preview={gen.Preview && result && generatedInput ? <gen.Preview input={generatedInput} settings={settings} level={level} variants={variants} result={result} /> : undefined}
          />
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
              onClick={resetAll}
            >
              초기화
            </ToolButton>
          </>
        }
      >
        <p className="text-sm text-gray-700">
          입력한 내용과 출력 결과를 모두 비웁니다{stackCount > 0 && <> — 쌓인 API <b>{stackCount}개</b> 목록도 함께 비워집니다 (API 테스트도 같은 목록을 씁니다)</>}. 프리셋과 설정은 유지됩니다.
        </p>
      </Modal>

      <ToastPopup child isActive={toastOn} setToast={setToastOn} addClass="fixed bottom-6 z-[120] text-sm md:text-sm lg:text-sm">
        {toast}
      </ToastPopup>
    </div>
  );
}
