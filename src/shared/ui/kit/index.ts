/**
 * sharedUI 공통 컴포넌트를 이 프레임에서 쓰기 쉽게 감싼 얇은 래퍼 모음.
 * sharedUI(src/shared/ui/sharedUI)는 공통 UI 컴포넌트를 그대로 쓰되, 회사 전용 부분만 바꿨다.
 *   - 외부 이미지 주소 → 로컬 아이콘 'icons/*.svg' (public/icons, scripts/draw-icons.mjs 로 생성)
 *   - 회사 업무 전용 컴포넌트(광고 배너 · 쿠폰 · 리포트 등)와 백업 파일은 제외 (스토리는 각 폴더의 storybook/ 에 새로 작성)
 */
export { cn } from '../sharedUI/common/cn';
export { StatusBadge } from '../sharedUI/Badge';
export { ButtonBox } from '../sharedUI/Button';
export { InfoText } from '../sharedUI/Info/InfoText';
export { Toggle } from '../sharedUI/Input/Toggle';
export * from './icons';
export * from './buttons';
export * from './choice';
export * from './ApiSelect';
export * from './inputs';
export * from './tone';
export * from './badges';
export * from './layout';
export * from './Modal';
export * from './swipe';
