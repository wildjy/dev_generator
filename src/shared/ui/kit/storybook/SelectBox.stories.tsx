import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { Stateful } from '@/shared/ui/storybook/story';
import { SelectBox } from '../SelectBox';

/** 선택 상자 (sharedUI Select 래퍼). placeholder 를 주면 빈 값을 고를 수 있고, 없으면 빈 값 선택을 무시한다 */
const meta = {
  title: 'kit/선택/SelectBox',
  component: SelectBox<string>,
  args: {
    name: 'type',
    value: 'string',
    onChange: fn(),
    options: [
      { value: 'string', label: '글자' },
      { value: 'number', label: '숫자' },
      { value: 'boolean', label: '참 · 거짓' },
    ],
  },
  render: (args) => (
    <Stateful init={args.value}>
      {(value, set) => (
        <SelectBox<string>
          {...args}
          value={value}
          onChange={(v) => {
            set(v);
            args.onChange(v);
          }}
        />
      )}
    </Stateful>
  ),
} satisfies Meta<typeof SelectBox<string>>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Placeholder: Story = { name: '고르기 전 안내', args: { name: 'type-empty', value: '', placeholder: '타입을 고르세요' } };
export const Disabled: Story = { name: '사용 안 함', args: { name: 'type-disabled', disabled: true } };

export default meta;
