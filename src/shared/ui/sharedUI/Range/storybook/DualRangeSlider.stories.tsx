import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { opts, Stateful } from '@/shared/ui/storybook/story';
import { DualRangeSlider } from '../DualRangeSlider';

/** 범위(시작 ~ 끝) 고르기. deadZones 안의 값은 고를 수 없다 — 기본값이 있으므로 필요 없으면 빈 배열을 준다 */
const meta = {
  title: 'sharedUI/Range/DualRangeSlider',
  component: DualRangeSlider,
  args: { min: 0, max: 10, step: 1, value: { from: 2, to: 7 }, deadZones: [], tick: { show: true, length: 10 }, onChange: fn() },
  argTypes: { type: opts('default', 'recom') },
  render: (args) => (
    <Stateful init={args.value}>
      {(value, set) => (
        <DualRangeSlider
          {...args}
          value={value}
          onChange={(from, to) => {
            set({ from, to });
            args.onChange(from, to);
          }}
        />
      )}
    </Stateful>
  ),
} satisfies Meta<typeof DualRangeSlider>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const WithInput: Story = { name: '숫자 칸', args: { input: { show: true, readonly: true } } };
export const Recom: Story = { name: '그림 바탕 (recom)', args: { type: 'recom', max: 9, tick: { show: true, length: 9 } } };

export default meta;
