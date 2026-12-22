import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { Stateful } from '@/shared/ui/storybook/story';
import StepBars from '../Step';

/** 단순한 진행 단계 — 동그라미 번호와 이름 */
const meta = {
  title: 'sharedUI/Stepbar/StepBars',
  component: StepBars,
  args: {
    steps: ['장바구니', '배송지', '결제'].map((label, i) => ({ label, isCompleted: i === 0 })),
    currentStep: 1,
    activeCircle: '',
    inactiveCircle: '',
    onStepClick: fn(),
  },
  decorators: [
    (Story) => (
      <div style={{ paddingBottom: 48 }}>
        <Story />
      </div>
    ),
  ],
  render: (args) => (
    <Stateful init={args.currentStep}>
      {(current, set) => (
        <StepBars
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
} satisfies Meta<typeof StepBars>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };

export default meta;
