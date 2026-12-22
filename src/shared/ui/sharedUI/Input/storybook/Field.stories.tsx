import type { Meta, StoryObj } from '@storybook/react-vite';
import { TextInput } from '../TextInput';
import { Field } from '../Field';

/** 라벨 + 입력 + 도움말 묶음 */
const meta = {
  title: 'sharedUI/Input/Field',
  component: Field,
  args: { label: '기본 주소', hint: '모든 요청 앞에 붙는 주소', children: <TextInput size="full" addId="field-url" label="https://api.example.com" /> },
  argTypes: { hint: { control: 'text' }, children: { control: false } },
} satisfies Meta<typeof Field>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const NoHint: Story = { name: '도움말 없이', args: { hint: undefined, children: <TextInput size="full" addId="field-nohint" label="https://api.example.com" /> } };

export default meta;
