import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '../../Button/Button';
import { ChipSwiper } from '../ChipSwiper';

/** 칩 줄 — 넓은 화면은 줄바꿈, 모바일(768px 미만)은 좌우로 넘긴다 */
const meta = {
  title: 'sharedUI/Swiper/ChipSwiper',
  component: ChipSwiper,
  args: { children: Array.from({ length: 12 }, (_, i) => <Button key={i} size="auto" mode="quarter" addClass="w-auto">항목 {i + 1}</Button>) },
  argTypes: { children: { control: false } },
} satisfies Meta<typeof ChipSwiper>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Mobile: Story = { name: '모바일', globals: { viewport: { value: 'mobile' } } };
/** active 순번의 칩이 보이게 넘긴다 */
export const Active: Story = { name: '모바일 · 고른 칩 보이기', args: { active: 8 }, globals: { viewport: { value: 'mobile' } } };

export default meta;
