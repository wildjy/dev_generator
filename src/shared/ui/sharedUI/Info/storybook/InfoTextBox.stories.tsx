import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts } from '@/shared/ui/storybook/story';
import { InfoTextBox } from '../InfoTextBox';

/** 안내 글 상자 — 테두리(line) 또는 바탕색(bg) */
const meta = {
  title: 'sharedUI/Info/InfoTextBox',
  component: InfoTextBox,
  args: {
    type: 'line',
    align: 'between',
    children: (
      <>
        <span>주문 금액</span>
        <b>124,000원</b>
      </>
    ),
  },
  argTypes: { display: opts('default', 'block'), type: opts('line', 'bg'), align: opts('between', 'left', 'center', 'right'), children: { control: false } },
} satisfies Meta<typeof InfoTextBox>;
type Story = StoryObj<typeof meta>;

export const Line: Story = { name: '테두리' };
export const Bg: Story = { name: '바탕색', args: { type: 'bg' } };
export const Center: Story = { name: '가운데', args: { align: 'center', children: '배송 준비 중입니다.' } };

export default meta;
