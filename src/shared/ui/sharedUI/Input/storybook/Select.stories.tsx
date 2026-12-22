import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { opts, Stateful } from '@/shared/ui/storybook/story';
import Select from '../Select';

/** 브라우저 기본 선택 상자 — 첫 항목은 항상 빈 값(label) */
const meta = {
  title: 'sharedUI/Input/Select',
  component: Select,
  args: {
    name: 'sort',
    label: '정렬',
    value: '',
    onChange: fn(),
    options: [
      { value: 'new', label: '최신순' },
      { value: 'low', label: '낮은 가격순' },
    ],
  },
  argTypes: { mode: opts('base', 'ghost', 'disabled'), size: opts('sm', 'md', 'lg') },
  render: (args) => (
    <Stateful init={args.value ?? ''}>
      {(value, set) => (
        <Select
          {...args}
          value={value}
          onChange={(e) => {
            set(e.target.value);
            args.onChange(e);
          }}
        />
      )}
    </Stateful>
  ),
} satisfies Meta<typeof Select>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Selected: Story = { name: '고른 상태', args: { name: 'sort-selected', value: 'low' } };
export const Disabled: Story = { name: '사용 안 함', args: { name: 'sort-disabled', disabled: true } };

export default meta;
