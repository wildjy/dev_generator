/** 페이지 조립(4단계) 생성기 공개 API */
export { pageGenerator } from './model/generator';
export type { PageInput, PageSettings } from './model/types';
// 미리 보기 위젯이 쓴다
export { pageRoutes } from './lib/generate';
export { screensOf } from './model/types';
