import { useEffect, useMemo, useRef, useState } from 'react';
import { apiItemKey, loadApiStack } from '@/entities/api';
import { workspaceKeys } from '@/shared/config/storage';
import { downloadText, load, loadRaw, pickTextFile, remove, save } from '@/shared/lib/io';
import { useStructure } from '@/shared/lib/project';
import type { AnyGenerator, GenerateResult, Level, ProjectInfo, Variants } from '@/shared/lib/generator';
import type { Dialog, Preset } from './types';

/** 생성기별로 마지막에 고른 쌓기 항목 — 설명서 등에 다녀와도 보던 API 가 그대로 (탭이 열려 있는 동안만) */
const lastFocus = new Map<string, string | null>();
/** 생성기별 골라서 합치기 상태 — 다른 단계에 다녀와도 고른 API 가 그대로 (탭이 열려 있는 동안만) */
const lastPick = new Map<string, { on: boolean; keys: string[] }>();
/** 생성기별로 마지막에 출력한 입력(snapshot) — 다른 단계에 다녀와도 출력 결과가 그대로 (탭이 열려 있는 동안만) */
const lastSnapshot = new Map<string, string | null>();

/**
 * 생성기 작업 화면의 상태와 동작 — 어떤 생성기(Generator 플러그인)든 같다.
 * - 입력 · 설정 · 레벨 · 쌓기 목록 저장, 코드 생성
 * - 예시 · 프리셋 · 가져오기/내보내기 · 초기화 · 팝업 · 알림
 */
export function useGeneratorWorkspace(gen: AnyGenerator) {
  const keys = useMemo(() => workspaceKeys(gen.id), [gen.id]);
  const fixInput = <T,>(v: T): T => (gen.fixInput ? (gen.fixInput(v) as T) : v);
  const [input, setInput] = useState(() => fixInput(load(keys.input, gen.defaultInput())));
  const [settings, setSettings] = useState(() => load(keys.settings, gen.defaultSettings()));
  const [level, setLevel] = useState<Level>(() => loadRaw<Level>(keys.level, 3));
  /** 프레임 공통 설정 (폴더 구조) — 헤더 · 다른 단계에서 바꿔도 바로 다시 생성 */
  const [structure] = useStructure();
  const project: ProjectInfo = useMemo(() => ({ structure }), [structure]);
  /** 출력 방식 탭 — 저장값이 없거나 없는 선택지면 각 묶음의 첫 선택지 */
  const [variants, setVariants] = useState<Variants>(() => {
    const saved = loadRaw<Variants>(keys.variants, {});
    return Object.fromEntries((gen.variants ?? []).map((g) => [g.key, g.options.some((o) => o.value === saved[g.key]) ? saved[g.key] : g.options[0].value]));
  });
  const setVariant = (key: string, value: string) => setVariants((v) => ({ ...v, [key]: value }));
  const [snapshot, setSnapshot] = useState<string | null>(() => lastSnapshot.get(gen.id) ?? null);
  useEffect(() => void lastSnapshot.set(gen.id, snapshot), [gen.id, snapshot]);
  const [errors, setErrors] = useState<string[]>([]);
  const [presets, setPresets] = useState<Preset[]>(() => loadRaw(keys.presets, []));
  const [dialog, setDialog] = useState<Dialog>(null);
  const [presetName, setPresetName] = useState('');
  const [toast, setToast] = useState('');
  const [toastOn, setToastOn] = useState(false);
  /** 쌓기 목록 (생성기가 generateMany 를 지원할 때) */
  const canStack = !!gen.generateMany && !!gen.itemKey;
  const [stack, setStack] = useState<unknown[]>(() => loadRaw<unknown[]>(keys.stack, []).map(fixInput));
  /** 출력 패널에서 고른 쌓기 항목 키 (null = 전체) — 그 API 의 파일만 보인다 */
  const [focus, setFocus] = useState<string | null>(() => lastFocus.get(gen.id) ?? null);

  /** 골라서 합치기 — 쌓인 목록 중 고른 항목만으로 합친 파일 */
  const [pick, setPick] = useState(() => lastPick.get(gen.id) ?? { on: false, keys: [] as string[] });

  useEffect(() => void lastFocus.set(gen.id, focus), [gen.id, focus]);
  useEffect(() => void lastPick.set(gen.id, pick), [gen.id, pick]);
  useEffect(() => save(keys.input, input), [keys, input]);
  useEffect(() => save(keys.settings, settings), [keys, settings]);
  useEffect(() => save(keys.level, level), [keys, level]);
  useEffect(() => save(keys.variants, variants), [keys, variants]);
  useEffect(() => save(keys.presets, presets), [keys, presets]);
  useEffect(() => save(keys.stack, stack), [keys, stack]);

  const notify = (msg: string) => {
    setToast(msg);
    setToastOn(true);
  };

  // 출력 버튼을 누른 시점의 입력(snapshot)으로 생성 → 레벨/설정 변경 시 즉시 재생성
  //   쌓기 지원 생성기는 쌓인 목록 전체로 생성 (출력할 때마다 목록에 추가/갱신)
  const result: GenerateResult | null = useMemo(() => {
    try {
      if (canStack) return stack.length ? gen.generateMany!(stack, settings, level, variants, project) : null;
      if (!snapshot) return null;
      return gen.generate(JSON.parse(snapshot), settings, level, variants, project);
    } catch (e) {
      return { files: [], warnings: [`생성 중 오류: ${(e as Error).message}`] };
    }
  }, [gen, canStack, stack, snapshot, settings, level, variants, project]);

  const keyOf = (v: unknown) => (gen.itemKey ? gen.itemKey(v) : '');
  /** 고른 항목 하나만 생성한 결과 ("이 API 코드만") — 목록에 없는 키면 null */
  const focusItem = canStack && focus ? stack.find((it) => keyOf(it) === focus) : undefined;
  const focusResult: GenerateResult | null = useMemo(() => {
    if (!focusItem) return null;
    try {
      return gen.generate(focusItem, settings, level, variants, project);
    } catch (e) {
      return { files: [], warnings: [`생성 중 오류: ${(e as Error).message}`] };
    }
  }, [gen, focusItem, settings, level, variants, project]);
  const picking = canStack && pick.on && stack.length > 1;
  const pickItems = useMemo(() => (picking ? stack.filter((it) => pick.keys.includes(gen.itemKey!(it))) : []), [gen, picking, stack, pick.keys]);
  const pickResult: GenerateResult | null = useMemo(() => {
    if (!pickItems.length) return null;
    try {
      return gen.generateMany!(pickItems, settings, level, variants, project);
    } catch (e) {
      return { files: [], warnings: [`생성 중 오류: ${(e as Error).message}`] };
    }
  }, [gen, pickItems, settings, level, variants, project]);
  const pickNeeds = useMemo(
    () => (pickItems.length && gen.stackNeeds ? gen.stackNeeds(pickItems) : []).map((n) => {
      const hit = stack.find((it) => (it as { fnName?: string }).fnName === n.name);
      return { ...n, key: hit ? gen.itemKey!(hit) : null };
    }),
    [gen, pickItems, stack],
  );
  const labelOf = (v: unknown) => (gen.itemLabel ? gen.itemLabel(v) : keyOf(v));
  const currentIndex = canStack ? stack.findIndex((it) => keyOf(it) === keyOf(input)) : -1;
  const currentChanged = currentIndex >= 0 && JSON.stringify(stack[currentIndex]) !== JSON.stringify(input);
  const stale = canStack ? currentChanged : snapshot !== null && snapshot !== JSON.stringify(input);

  /** 출력에 성공할 때마다 1 씩 — 좁은 화면에서 결과 쪽으로 넘기는 신호 (SplitPanes showRightKey) */
  const [outputSeq, setOutputSeq] = useState(0);
  /** 결과 화면에서 입력창에 불러올 때마다 1 씩 — 좁은 화면에서 입력 쪽으로 (SplitPanes showLeftKey) */
  const [loadSeq, setLoadSeq] = useState(0);
  const generate = () => {
    const errs = gen.validate(input);
    setErrors(errs);
    if (errs.length) return;
    restored.current = false;
    setOutputSeq((n) => n + 1);
    if (!canStack) {
      setSnapshot(JSON.stringify(input));
      return;
    }
    const copy = JSON.parse(JSON.stringify(input));
    // 출력한 API 를 고른 상태로 — 그 API 의 파일부터 보이게 ("전체" 로 전환 가능)
    setFocus(keyOf(input));
    setPick((p) => ({ ...p, on: false }));
    if (currentIndex >= 0) {
      setStack(stack.map((it, i) => (i === currentIndex ? copy : it)));
      notify(`목록의 "${labelOf(input)}" 을(를) 갱신했습니다.`);
    } else {
      setStack([...stack, copy]);
      notify(`"${labelOf(input)}" 을(를) 목록에 추가했습니다. (총 ${stack.length + 1}개)`);
    }
  };

  /** 쌓인 항목이 필요로 하는데 목록에 없는 항목 + 불러올 곳 */
  const needs = useMemo(
    () => (canStack && gen.stackNeeds ? gen.stackNeeds(stack).map((n) => ({ ...n, from: gen.findItem?.(n.name, stack)?.from ?? null })) : []),
    [gen, canStack, stack],
  );

  const stackProps = canStack
    ? {
        needs,
        pick: {
          on: picking,
          keys: pickItems.map(keyOf),
          // 처음 켜면 보던 API 부터 고른 상태로
          onToggle: (on: boolean) => setPick((p) => ({ on, keys: on && !p.keys.length && focus ? [focus] : p.keys })),
          onChange: (next: string[]) => setPick({ on: true, keys: next }),
          needs: pickNeeds,
        },
        onLoadNeed: (name: string) => {
          const hit = gen.findItem?.(name, stack);
          if (!hit) return notify(`"${name}" 을(를) 예시 · Swagger 문서에서 찾지 못했습니다 — 직접 입력해 "출력" 으로 쌓으세요.`);
          setInput(JSON.parse(JSON.stringify(hit.input)));
          setLoadSeq((n) => n + 1);
          notify(`"${name}" 을(를) ${hit.from}에서 입력창에 불러왔습니다 — "출력" 을 누르면 쌓입니다.`);
        },
        onMove: (from: number, to: number) => {
          if (from === to || to < 0 || to >= stack.length) return;
          const next = [...stack];
          const [it] = next.splice(from, 1);
          next.splice(to, 0, it);
          setStack(next);
          notify(`"${labelOf(it)}" 을(를) ${to + 1}번째로 옮겨 다시 만들었습니다 (타입 이름이 겹치면 앞의 API 가 원래 이름, 파일 안 순서도 이 순서).`);
        },
        items: stack.map((it) => ({ key: keyOf(it), label: labelOf(it) })),
        currentIndex,
        currentLabel: labelOf(input),
        focusKey: focusItem ? focus : null,
        onAll: () => setFocus(null),
        onLoad: (i: number) => {
          setInput(JSON.parse(JSON.stringify(stack[i])));
          setFocus(keyOf(stack[i]));
          notify(`"${labelOf(stack[i])}" 을(를) 입력창에 불러왔습니다.`);
        },
        onRemove: (i: number) => {
          notify(`"${labelOf(stack[i])}" 을(를) 목록에서 뺐습니다.`);
          setStack(stack.filter((_, j) => j !== i));
        },
        onClear: () => {
          setStack([]);
          setFocus(null);
          setPick({ on: false, keys: [] });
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

  /** 초기화 — 입력 · 출력(snapshot) · 오류 · 쌓인 목록까지 비운다 (프리셋 · 설정 · 레벨은 유지). 쌓기 생성기는 출력이 쌓인 목록으로 그려지므로 목록도 비워야 오른쪽이 비워진다 */
  const resetAll = () => {
    setInput(gen.defaultInput());
    setSnapshot(null);
    setErrors([]);
    remove(keys.drafts);
    if (canStack) setStack([]);
    setPick({ on: false, keys: [] });
    setDialog(null);
    notify(canStack && stack.length ? `입력과 쌓인 API ${stack.length}개 · 출력 결과를 초기화했습니다.` : '입력과 출력 결과를 초기화했습니다.');
  };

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
    setInput(fixInput({ ...gen.defaultInput(), ...(p.input as object) }));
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

  /** 단계 이동 때 넘길 API 키 — 1단계 쌓기 목록에 있는 API 만 (예시로 불러온 API 는 넘겨도 받을 화면에 없다) */
  const ownKey = gen.apiKeyOf?.(input) ?? null;
  const stepApiKey = useMemo(() => {
    if (canStack) return focusItem ? focus : currentIndex >= 0 ? keyOf(input) : null;
    return ownKey && loadApiStack().some((a) => apiItemKey(a) === ownKey) ? ownKey : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canStack, focusItem, focus, currentIndex, input, ownKey]);
  /** 지금 입력을 출력했는지 — 다음 단계 버튼은 출력한 뒤에만 보인다 */
  const snapshotKey = useMemo(() => (snapshot ? (gen.apiKeyOf?.(JSON.parse(snapshot)) ?? null) : null), [gen, snapshot]);
  const outputDone = !errors.length && !!result && (canStack ? currentIndex >= 0 : snapshot !== null && snapshotKey === ownKey);
  // 되살린 출력 결과가 단계 이동으로 들고 온 API 것이 아니면 비운다 (이 화면에서 새로 출력한 뒤에는 그대로 — "입력이 바뀜" 안내로 충분)
  const restored = useRef(snapshot !== null);
  useEffect(() => {
    if (restored.current && snapshotKey !== ownKey) setSnapshot(null);
  }, [snapshotKey, ownKey]);

  // 다른 단계에서 들고 온 API (1단계) — 쌓인 그 API 를 고르고 입력창에 불러온다. 출력하지 않은 입력이 있으면 입력창은 지킨다
  useEffect(() => {
    const key = canStack ? loadRaw<string>(keys.pick, '') : '';
    if (!key) return;
    remove(keys.pick);
    const item = stack.find((it) => keyOf(it) === key);
    if (!item) return;
    setFocus(key);
    setPick((p) => ({ ...p, on: false }));
    if (keyOf(input) === key) return;
    const unsaved = JSON.stringify(input) !== JSON.stringify(gen.defaultInput()) && (currentIndex < 0 || currentChanged);
    if (unsaved) notify(`출력하지 않은 입력이 있어 입력창은 그대로 두었습니다. "${labelOf(item)}" 은(는) 쌓인 목록에서 누르면 불러옵니다.`);
    else setInput(JSON.parse(JSON.stringify(item)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const Form = gen.Form;
  const SettingsForm = gen.SettingsForm;

  /** 마지막으로 출력한 입력 (미리 보기용 — 쌓기 생성기는 지금 입력) */
  const generatedInput = useMemo(() => (canStack ? input : snapshot ? JSON.parse(snapshot) : null), [canStack, input, snapshot]);
  return { stepApiKey, outputDone, loadSeq, outputSeq, focusResult, pickResult, generatedInput, stackCount: canStack ? stack.length : 0, resetAll, input, setInput, settings, setSettings, level, setLevel, variants, setVariant, setSnapshot, errors, setErrors, presets, setPresets, dialog, setDialog, presetName, setPresetName, toast, toastOn, setToastOn, canStack, notify, result, currentIndex, stale, generate, stackProps, openSavePreset, savePreset, loadPreset, exportAll, importAll, Form, SettingsForm };
}
