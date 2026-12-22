import type { Meta, StoryObj } from '@storybook/react-vite';
import { ToolTipTexts } from '../ToolTipTexts';

/** 툴팁 안에 넣는 제목 · 설명 글 */
const meta = {
  title: 'sharedUI/ToolTip/ToolTipTexts',
  component: ToolTipTexts,
  args: { title: '재고', text: '지금 바로 보낼 수 있는 수량입니다.' },
  argTypes: { title: { control: 'text' }, text: { control: 'text' } },
} satisfies Meta<typeof ToolTipTexts>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const TextOnly: Story = { name: '설명만', args: { title: undefined } };

export default meta;
