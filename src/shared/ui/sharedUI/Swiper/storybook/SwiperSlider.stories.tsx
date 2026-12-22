import type { Meta, StoryObj } from '@storybook/react-vite';
import { SwiperSlide } from 'swiper/react';
import { fn } from 'storybook/test';
import { Box, opts } from '@/shared/ui/storybook/story';
import { SwiperSlider } from '../SwiperSlider';

const slides = Array.from({ length: 8 }, (_, i) => (
  <SwiperSlide key={i} style={{ width: 200 }}>
    <Box style={{ height: 120, marginRight: 12 }}>상품 {i + 1}</Box>
  </SwiperSlide>
));

/** 좌우 넘기기 — 화살표 · 쪽 표시 · 스크롤 막대 · 자동 넘기기. id 는 화면 안에서 겹치지 않게 준다 */
const meta = {
  title: 'sharedUI/Swiper/SwiperSlider',
  component: SwiperSlider,
  args: { id: 'slider', children: slides, arrow: { show: true }, onSlideChange: fn() },
  argTypes: { slideType: opts('slide', 'fade'), children: { control: false } },
  decorators: [
    (Story) => (
      <div style={{ paddingBottom: 48 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SwiperSlider>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '화살표' };
export const Pager: Story = { name: '쪽 표시', args: { id: 'slider-pager', pager: { show: true }, slidesPerView: 1, freeMode: false } };
export const Fraction: Story = { name: '숫자 쪽 표시', args: { id: 'slider-fraction', controller: { show: true, type: 'fraction' }, pager: { show: true, type: 'fraction' }, slidesPerView: 1, freeMode: false } };
export const Scrollbar: Story = { name: '스크롤 막대', args: { id: 'slider-scrollbar', arrow: { show: false }, scrollbar: { show: true } } };
export const Autoplay: Story = { name: '자동 넘기기', args: { id: 'slider-auto', autoplay: { auto: true, delay: 2000 }, slidesPerView: 1, freeMode: false } };

export default meta;
