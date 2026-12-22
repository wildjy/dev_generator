import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { opts, Row } from '@/shared/ui/storybook/story';
import { Toggle } from '../Toggle';

const COLORS = ['primary', 'success', 'warning', 'danger'] as const;

/** 켜고 끄는 스위치 */
const meta = {
  title: 'sharedUI/Input/Toggle',
  component: Toggle,
  args: { label: '알림 받기', size: 'md', color: 'primary', onChange: fn() },
  argTypes: { size: opts('sm', 'md', 'lg'), color: opts(...COLORS), innerText: opts('show', 'hide'), labelPosition: opts('left', 'right') },
} satisfies Meta<typeof Toggle>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const On: Story = { name: '켜진 상태', args: { defaultChecked: true } };
export const Sizes: Story = {
  name: '크기 (size)',
  render: (args) => (
    <Row>
      {(['sm', 'md', 'lg'] as const).map((size) => (
        <Toggle key={size} {...args} size={size} label={size} defaultChecked />
      ))}
    </Row>
  ),
};
export const Colors: Story = {
  name: '색 (color)',
  render: (args) => (
    <Row>
      {COLORS.map((color) => (
        <Toggle key={color} {...args} color={color} label={color} defaultChecked />
      ))}
    </Row>
  ),
};
export const InnerText: Story = { name: 'ON · OFF 글자', args: { innerText: 'show', defaultChecked: true } };
export const LabelLeft: Story = { name: '라벨 왼쪽', args: { labelPosition: 'left' } };
export const Disabled: Story = { name: '사용 안 함', args: { disabled: true } };

export default meta;
