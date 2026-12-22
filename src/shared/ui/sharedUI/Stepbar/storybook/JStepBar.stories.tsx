import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { framed } from '@/shared/ui/storybook/story';
import { type JStep, JStepBar } from '../JStepBar';

const STEPS: JStep[] = [
  { id: 1, label: { label: '기본 정보', userName: '홍길동' }, url: '#/', result: { active: true, value: '입력 완료' } },
  { id: 2, label: '배송지', url: '#/', result: { active: true, value: '입력 완료' } },
  { id: 3, label: '상품 담기', url: '#/', result: { active: true, value: 5 } },
  { id: 4, label: '결제', url: '#/', result: { active: false, value: '결제하기' } },
  { id: 5, label: '후기', url: '#/', result: { active: false, value: undefined, disabled: true, message: '준비 중', alertMsg: '아직 쓸 수 없습니다.' } },
];

/** 단계별 결과가 붙는 진행 줄 — 모바일(isMobile)은 isOpenLayer 로 여는 아래 시트. 3번째 단계의 값에는 "/20개" 가 붙는다 */
const meta = {
  title: 'sharedUI/Stepbar/JStepBar',
  component: JStepBar,
  args: { step: STEPS, isMobile: false, isOpenLayer: false, onClose: fn() },
  parameters: framed(440),
} satisfies Meta<typeof JStepBar>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'PC', globals: { viewport: { value: 'desktop' } } };
export const NotStarted: Story = {
  name: '아직 시작 전',
  args: { step: STEPS.map((s) => ({ ...s, result: { active: false, value: undefined } })) },
  globals: { viewport: { value: 'desktop' } },
};
export const Mobile: Story = { name: '모바일 시트', args: { isMobile: true, isOpenLayer: true }, globals: { viewport: { value: 'mobile' } } };

export default meta;
