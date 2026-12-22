import type { Meta, StoryObj } from '@storybook/react-vite';
import { SwiperSlide } from 'swiper/react';
import { fn } from 'storybook/test';
import { Box } from '@/shared/ui/storybook/story';
import { SwiperGroup } from '../SwiperGroup';

const slides = Array.from({ length: 8 }, (_, i) => (
  <SwiperSlide key={i} style={{ width: 200 }}>
    <Box style={{ height: 120, marginRight: 12 }}>상품 {i + 1}</Box>
  </SwiperSlide>
));

/** 카드 묶음 넘기기 — 끌거나 양옆 화살표로 넘긴다. 쪽 표시는 pager. id 는 화면 안에서 겹치지 않게 준다 */
const meta = {
  title: 'sharedUI/Swiper/SwiperGroup',
  component: SwiperGroup,
  args: { id: 'group', children: slides, onSlideChange: fn() },
  argTypes: { children: { control: false } },
  decorators: [
    (Story) => (
      <div style={{ paddingBottom: 48 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SwiperGroup>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Pager: Story = { name: '쪽 표시', args: { id: 'group-pager', slidesPerView: 1, freeMode: false, pager: true } };
export const NoArrow: Story = { name: '화살표 없이', args: { id: 'group-no-arrow', arrow: false } };
export const PerView: Story = { name: '한 번에 3개', args: { id: 'group-3', slidesPerView: 3 } };

export default meta;
