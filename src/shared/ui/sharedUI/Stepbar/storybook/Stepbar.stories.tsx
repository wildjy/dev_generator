import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { StepBar } from '../Stepbar';

/** 진행 단계 — 768px 이상에서만 보인다. 1280px 이상은 번호만 보이고 아래 화살표로 이름을 펼친다 */
const meta = {
  title: 'sharedUI/Stepbar/StepBar',
  component: StepBar,
  args: { step: [
  { name: '장바구니', label: 'STEP 1', url: '#/' },
  { name: '배송지', label: 'STEP 2', url: '#/' },
  { name: '결제', label: 'STEP 3', url: '#/' },
  { name: '완료', label: 'STEP 4', url: '#/' },
], currentStep: 1, onStepClick: fn() },
  globals: { viewport: { value: 'desktop' } },
} satisfies Meta<typeof StepBar>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'PC' };
export const Tablet: Story = { name: '태블릿', globals: { viewport: { value: 'tablet' } } };

export default meta;
