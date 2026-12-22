import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { opts, Row } from '@/shared/ui/storybook/story';
import { CheckBox } from '../CheckBox';

const MODES = ['base', 'text', 'rectangle', 'icon', 'toggle'] as const;

/** 체크박스 — mode 로 상자 · 글자 · 사각 · 아이콘 · 켜고 끄기 모양을 고른다 */
const meta = {
  title: 'sharedUI/Input/CheckBox',
  component: CheckBox,
  args: { label: '약관에 동의합니다', name: 'agree', value: 'agree', onChange: fn() },
  argTypes: { mode: opts(...MODES), size: opts('sm', 'md', 'lg', 'auto'), color: opts('base', 'fill', 'switch', 'lineCheck'), round: opts('base', 'none', 'md', 'lg', 'full'), icon: { control: false } },
} satisfies Meta<typeof CheckBox>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Checked: Story = { name: '켜진 상태', args: { defaultChecked: true } };
export const Sizes: Story = {
  name: '크기 (size)',
  render: (args) => (
    <Row>
      {(['sm', 'md', 'lg'] as const).map((size) => (
        <CheckBox key={size} {...args} size={size} label={size} defaultChecked />
      ))}
    </Row>
  ),
};
export const Rectangle: Story = { name: '사각 (rectangle)', args: { mode: 'rectangle', color: 'fill', label: '무료 배송', defaultChecked: true } };
export const Text: Story = { name: '글자 (text)', args: { mode: 'text', label: '무료 배송', defaultChecked: true } };
export const IconMode: Story = { name: '아이콘 (icon)', args: { mode: 'icon', label: '재고 있음' } };
export const ToggleMode: Story = { name: '켜고 끄기 (toggle)', args: { mode: 'toggle', color: 'switch', label: '알림', defaultChecked: true } };
export const LineCheck: Story = { name: '선 체크 (lineCheck)', args: { color: 'lineCheck', defaultChecked: true } };
export const Disabled: Story = { name: '사용 안 함', args: { disabled: true, defaultChecked: true } };

export default meta;
