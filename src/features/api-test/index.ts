/** features/api-test — 생성 코드를 브라우저에서 실행해 보는 실행기 (목 서버 · 실제 서버 · 시나리오) */
export type { ErrorCategory, ErrorInfo, ErrorOrigin, ErrorSource, Exchange, InvalidateRow, RunOptions, RunResult, Scenario, TypeRow } from './model/types';
export { SCENARIOS } from './model/constants';
export { runTest } from './model/runTest';
export { checkType } from './lib/checkType';
export { defaultValue, sampleFile } from './lib/args';
export { buildPreview, type Preview, type PreviewOptions, type PreviewView } from './model/usagePreview';
export type { UsageFlavor } from './lib/usage';
// 생성 코드를 화면에 그려 보는 다른 위젯(상태 · 폼 미리 보기)이 쓰는 실행 부품
export { makeLoader, moduleOf } from './lib/loader';
export { createEnv, type EnvOptions } from './model/env';
export { describeRules, filterRules } from './lib/filterRows';
export { exampleRowCount, type GrowPlan, MAX_ROWS } from './lib/growRows';
export { DEFAULT_SIZE } from './lib/listMock';
export { createRowEdits, mergeRowEdits, type RowEditPlan } from './lib/editRows';
export { sharedUiExternals } from './lib/sharedModules';
