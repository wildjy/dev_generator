/** UI 컴포넌트(3단계) 생성기 공개 API */
export { componentGenerator, COMPONENT_ID } from './model/generator';
export type { ComponentInput, ComponentSettings } from './model/types';
// 미리 보기 위젯이 쓴다 (생성 · 화면 props · 그릴 컴포넌트)
export { generateComponent, previewComponent, previewProps } from './lib/generate';
