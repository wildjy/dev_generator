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

/** 카드 묶음 넘기기 — 끌어서 넘긴다. 화살표 · 쪽 표시는 SwiperController 에 controller 를 넘기지 않아 그려지지 않는다 (필요하면 SwiperSlider) */
const meta = {
  title: 'sharedUI/Swiper/SwiperGroup',
  component: SwiperGroup,
  args: { id: 'group', children: slides, onSlideChange: fn() },
  argTypes: { children: { control: false } },
} satisfies Meta<typeof SwiperGroup>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const PerView: Story = { name: '한 번에 3개', args: { id: 'group-3', slidesPerView: 3 } };

export default meta;
