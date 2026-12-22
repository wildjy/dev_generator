import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts } from '@/shared/ui/storybook/story';
import ToggleBox from '../ToggleBox';

/** 머리를 누르면 내용이 펼쳐지는 상자 */
const meta = {
  title: 'sharedUI/ToggleBox/ToggleBox',
  component: ToggleBox,
  args: { isOpen: false, size: 'md', align: 'left', icon: 'default' },
  argTypes: { size: opts('sm', 'md', 'lg'), align: opts('left', 'center', 'right'), icon: opts('none', 'default', 'plus'), children: { control: false } },
  render: (args) => (
    <ToggleBox {...args}>
      <ToggleBox.Top>배송 안내</ToggleBox.Top>
      <ToggleBox.Bottom>주문 후 2~3일 걸립니다.</ToggleBox.Bottom>
    </ToggleBox>
  ),
} satisfies Meta<typeof ToggleBox>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Open: Story = { name: '열린 상태', args: { isOpen: true } };
export const Plus: Story = { name: '더하기 아이콘', args: { icon: 'plus' } };

export default meta;
