/**
 * 한 줄 조작 부품(Button · TextInput · Select) 높이 — 같은 size 를 주면 한 줄에 놓여도 높이가 같다.
 * 부품의 cva size 변형이 이 값을 쓰고, 생성 코드의 칸 줄(체크박스 · 라디오 묶음)도 이 값으로 맞춘다.
 */
export const CONTROL_HEIGHT = {
  /** 28 · 32(480px~) · 40(768px~) · 38px(lg) */
  sm: 'h-[1.75rem] sm:h-8 md:h-[2.5rem] lg:h-[2.375rem]',
  /** 40 · 44 · 48px */
  md: 'h-10 sm:h-11 md:h-12',
} as const;

/** 같은 높이를 최소 높이로 (여러 줄로 넘칠 수 있는 묶음 — 라디오 · 체크 목록) */
export const CONTROL_MIN_HEIGHT = {
  sm: 'min-h-[1.75rem] sm:min-h-8 md:min-h-[2.5rem] lg:min-h-[2.375rem]',
  md: 'min-h-10 sm:min-h-11 md:min-h-12',
} as const;
