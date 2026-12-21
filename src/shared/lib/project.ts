/**
 * 프레임 공통 설정 — 폴더 구조 (모든 단계가 같은 값을 따른다).
 * 처음 열 때 한 번 고르고(앱의 "폴더 구조 고르기" 창), 헤더 버튼 · 각 단계 출력 패널 칩 · 1단계 ⚙ 설정에서 바꾼다.
 * 예전에는 1단계 설정(api-query:settings) 안에 있었다 — 공통 키가 없으면 그 값을 한 번 옮겨 담는다.
 */
import { useEffect, useState } from 'react';
import { STORAGE_KEY } from '@/shared/config/storage';
import { DEFAULT_STRUCTURE, STRUCTURES, type StructureId } from '@/shared/config/structure';
import { loadRaw, onSaved, save } from './io';

const KEY = STORAGE_KEY.project;
const isStructure = (v: unknown): v is StructureId => STRUCTURES.some((s) => s.id === v);

/** 지금 폴더 구조 — 공통 키 → (없으면) 예전 1단계 설정 값 → 기본(FSD) */
export function loadStructure(): StructureId {
  const saved = loadRaw<unknown>(KEY.structure, null);
  if (isStructure(saved)) return saved;
  const legacy = loadRaw<{ structure?: unknown }>(STORAGE_KEY.apiQuery.settings, {}).structure;
  return isStructure(legacy) ? legacy : DEFAULT_STRUCTURE;
}

/** 폴더 구조 저장 — 구독 중인 화면(useStructure)이 바로 다시 그린다 */
export const saveStructure = (id: StructureId) => save(KEY.structure, id);

/** 처음 고르기 창을 거쳤는지 (고르든 "나중에" 든 한 번 닫으면 true) */
export const isStructureChosen = () => loadRaw<boolean>(KEY.structureChosen, false) === true;
export const markStructureChosen = () => save(KEY.structureChosen, true);

/** 폴더 구조 읽기 · 바꾸기 훅 — 다른 곳에서 바꿔도(헤더 · 다른 단계) 같이 바뀐다 */
export function useStructure(): [StructureId, (id: StructureId) => void] {
  const [id, setId] = useState(loadStructure);
  useEffect(() => onSaved(KEY.structure, () => setId(loadStructure())), []);
  return [id, saveStructure];
}
