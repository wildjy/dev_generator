import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts } from '@/shared/ui/storybook/story';
import { SubTitle } from '../SubTitle';

/** 제목 아래 설명 */
const meta = {
  title: 'sharedUI/Title/SubTitle',
  component: SubTitle,
  args: { children: '최근 30일 동안의 주문입니다.', align: 'left' },
  argTypes: { align: opts('left', 'center', 'right'), children: { control: 'text' }, tag: opts('p', 'div', 'span') },
} satisfies Meta<typeof SubTitle>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Color: Story = { name: '색 바꾸기', args: { setColor: 'text-blue-800' } };
export const Center: Story = { name: '가운데', args: { align: 'center' } };

export default meta;
