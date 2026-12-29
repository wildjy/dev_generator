/**
 * 상태 · 폼(2단계) 생성의 바탕 — 폼 입력 → 입력칸 정보 · 이름 · 파일 경로(문맥) · 화면 코드.
 * 2단계 상태 · 폼 생성기와 3단계 UI 컴포넌트(입력 · 검색 화면)가 같이 쓴다. 흔한 이름은 Form 을 붙여 내보낸다.
 */
export { controlFor, formBaseName, fixedReason, formFromApi, isRawLabel, listBaseName, mergeFormApi, refreshFormLabels } from './fromApi';
export {
  type FieldInfo,
  type Messages as FieldMessages,
  type Node as FieldNode,
  FORMAT_RE,
  formatRe,
  fileRules,
  patternRe,
  unionOf,
  litOf,
  fieldInfos,
  at as fieldAt,
  tree as fieldTree,
  printObject,
  sendExpr,
  eun,
} from './fields';
export {
  type Names as FormNames,
  type Ctx as FormCtx,
  type ArgShape as FormArgShape,
  kebab,
  makeNames as makeFormNames,
  makeCtx as makeFormCtx,
  appSliceSpec,
  typedReduxHooks,
  argShape as formArgShape,
  gateProps as formGateProps,
  screenHookOf,
  takesInitial,
  passesResult,
} from './ctx';
export { confirmPopup, isDirectForm, isLoginApi, button as viewButton, submitLabel } from './view';
export { isEditApi, linkedSource, type SourcePlan, sourcePlan } from './source';
export { isPropField, propInfos, propSamples } from './fields';
export { type ViewParts as FormViewParts, viewParts as formViewParts } from './view';
export { validateForm } from './validate';
export { canHaveWhen, isHideable, linkedFields, needsWhen, whenCall, whenDecl, whenFields } from './when';
