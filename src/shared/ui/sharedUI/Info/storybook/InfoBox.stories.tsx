import type { Meta, StoryObj } from '@storybook/react-vite';
import { InfoBox } from '../InfoBox';

/** 가운데 정렬 안내 상자 */
const meta = {
  title: 'sharedUI/Info/InfoBox',
  component: InfoBox,
  args: { children: '주문 내역이 없습니다.' },
  argTypes: { children: { control: 'text' } },
} satisfies Meta<typeof InfoBox>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };

export default meta;
