import type { Meta, StoryObj } from '@storybook/react-vite';
import { SwiperSlide } from 'swiper/react';
import { fn } from 'storybook/test';
import { Box } from '@/shared/ui/storybook/story';
import Swiper from '../Swiper';

const slides = Array.from({ length: 8 }, (_, i) => (
  <SwiperSlide key={i} style={{ width: 200 }}>
    <Box style={{ height: 120, marginRight: 12 }}>상품 {i + 1}</Box>
  </SwiperSlide>
));

/** 좌우 넘기기 (예전 방식) — id 로 화살표를 연결하므로 화면 안에서 겹치지 않게 준다. 새로 만들 때는 SwiperSlider */
const meta = {
  title: 'sharedUI/Swiper/Swiper',
  component: Swiper,
  args: { id: 1, slides: [], arrow: true, pager: false, children: slides, onSlideChange: fn() },
  argTypes: { children: { control: false }, slides: { control: false } },
} satisfies Meta<typeof Swiper>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '화살표' };
export const NoArrow: Story = { name: '화살표 없이', args: { id: 2, arrow: false } };

export default meta;
