import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts } from '@/shared/ui/storybook/story';
import AccordionOne from '../AccordionOne';

const ITEMS = [
  { q: '배송은 얼마나 걸리나요?', a: '주문 후 2~3일 걸립니다.' },
  { q: '주문을 취소할 수 있나요?', a: '배송 전까지 취소할 수 있습니다.' },
  { q: '교환은 어떻게 하나요?', a: '받은 날부터 7일 안에 신청하세요.' },
];

/** 펼침 목록 — 한 번에 하나만 열린다 */
const meta = {
  title: 'sharedUI/Accordion/AccordionOne',
  component: AccordionOne,
  args: { motion: true, icon: 'base' },
  argTypes: { icon: opts('base', 'plus', 'arrow', 'none'), children: { control: false } },
  render: ({ icon, ...args }) => (
    <AccordionOne {...args}>
      {ITEMS.map(({ q, a }) => (
        <AccordionOne.Item key={q}>
          <AccordionOne.Top icon={icon}>{q}</AccordionOne.Top>
          <AccordionOne.Bottom>
            <p style={{ padding: 16 }}>{a}</p>
          </AccordionOne.Bottom>
        </AccordionOne.Item>
      ))}
    </AccordionOne>
  ),
} satisfies Meta<React.ComponentProps<typeof AccordionOne> & { icon?: 'base' | 'plus' | 'arrow' | 'none' }>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Plus: Story = { name: '더하기 아이콘', args: { icon: 'plus' } };
export const NoMotion: Story = { name: '움직임 없이', args: { motion: false } };

export default meta;
