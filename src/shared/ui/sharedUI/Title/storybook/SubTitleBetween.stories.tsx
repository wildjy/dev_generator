import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts } from '@/shared/ui/storybook/story';
import { SubTitleBetween } from '../SubTitleBetween';

/** 양쪽에 제목과 보조 글을 둔 줄 */
const meta = {
  title: 'sharedUI/Title/SubTitleBetween',
  component: SubTitleBetween,
  args: { title: '주문 내역', sub: '단위: 원', subColor: 'text-gray-400' },
  argTypes: { mode: opts('', 'type1'), tag: opts('p', 'h2', 'h3'), children: { control: false } },
} satisfies Meta<typeof SubTitleBetween>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
/** 480px 미만에서 보조 글이 다음 줄로 내려간다 */
export const Type1: Story = { name: '모바일 줄 내림 (type1)', args: { mode: 'type1' }, globals: { viewport: { value: 'mobile' } } };

export default meta;
