import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { opts, Stack } from '@/shared/ui/storybook/story';
import { TextInput } from '../TextInput';

const MODES = ['base', 'ghost', 'success', 'warning', 'error'] as const;

/** 한 줄 입력 — label 이 안내 글(placeholder)로도 쓰인다 */
const meta = {
  title: 'sharedUI/Input/TextInput',
  component: TextInput,
  args: { addId: 'text-input', label: '이름', size: 'base', mode: 'base', onChange: fn() },
  argTypes: { size: opts('base', 'sm', 'md', 'lg', 'full'), mode: opts(...MODES), align: opts('left', 'center', 'right'), icon: { control: false } },
} satisfies Meta<typeof TextInput>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
/** success · error 는 값이 있을 때 오른쪽에 표시가 뜬다. 테두리 색은 입력 중(focus)에 바뀐다 */
export const Modes: Story = {
  name: '상태 (mode)',
  render: (args) => (
    <Stack style={{ gap: 24 }}>
      {MODES.map((mode) => (
        <TextInput key={mode} {...args} addId={`mode-${mode}`} mode={mode} label={mode} defaultValue={mode} />
      ))}
    </Stack>
  ),
};
export const Small: Story = { name: '작게 (sm)', args: { addId: 'text-sm', size: 'sm' } };
export const Readonly: Story = { name: '읽기 전용', args: { addId: 'text-readonly', readonly: 'true', defaultValue: '키보드' } };
export const Disabled: Story = { name: '사용 안 함', args: { addId: 'text-disabled', disabled: true, defaultValue: '키보드' } };

export default meta;
