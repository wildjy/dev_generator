import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { Stateful } from '@/shared/ui/storybook/story';
import StepBarClick from '../StepBarClick';

/** 눌러서 옮기는 진행 단계 — 모바일은 번호만 */
const meta = {
  title: 'sharedUI/Stepbar/StepBarClick',
  component: StepBarClick,
  args: { step: [
  { name: '장바구니', label: 'STEP 1' },
  { name: '배송지', label: 'STEP 2' },
  { name: '결제', label: 'STEP 3' },
  { name: '완료', label: 'STEP 4' },
], currentStep: 1, onStepClick: fn() },
  render: (args) => (
    <Stateful init={args.currentStep}>
      {(current, set) => (
        <StepBarClick
          {...args}
          currentStep={current}
          onStepClick={(i) => {
            set(i);
            args.onStepClick?.(i);
          }}
        />
      )}
    </Stateful>
  ),
} satisfies Meta<typeof StepBarClick>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Mobile: Story = { name: '모바일', globals: { viewport: { value: 'mobile' } } };

export default meta;
