import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { opts, Stateful } from '@/shared/ui/storybook/story';
import { ScoreOption } from '../ScoreOption';

/** 제목이 있는 선택 목록 — 여러 개를 나란히 두고 하나씩 고르게 한다 */
const meta = {
  title: 'sharedUI/DropDown/ScoreOption',
  component: ScoreOption,
  args: {
    title: '별점',
    align: 'center',
    selectValue: '4',
    onChangeSelect: fn(),
    options: [
      { value: '5', label: '5점' },
      { value: '4', label: '4점' },
      { value: '3', label: '3점' },
      { value: '0', label: '없음', disabled: true },
    ],
  },
  argTypes: { align: opts('left', 'center') },
  render: (args) => (
    <Stateful init={args.selectValue}>
      {(value, set) => (
        <ScoreOption
          {...args}
          selectValue={value}
          onChangeSelect={(o) => {
            set(o.value);
            args.onChangeSelect(o);
          }}
        />
      )}
    </Stateful>
  ),
} satisfies Meta<typeof ScoreOption>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Left: Story = { name: '왼쪽 맞춤', args: { align: 'left' } };

export default meta;
