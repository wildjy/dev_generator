import type { Meta, StoryObj } from '@storybook/react-vite';
import SwiperTab from '../SwiperTab';

/** 좌우로 넘기는 링크 탭 — 고른 탭은 active: 'active' */
const meta = {
  title: 'sharedUI/Swiper/SwiperTab',
  component: SwiperTab,
  args: {
    id: 10,
    slides: ['전체', '전자제품', '가구', '주방', '의류', '도서', '운동', '식품'].map((title, i) => ({ title, url: '#/', active: i === 1 ? 'active' : '' })),
  },
} satisfies Meta<typeof SwiperTab>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Mobile: Story = { name: '모바일 (넘기기)', args: { id: 11 }, globals: { viewport: { value: 'mobile' } } };

export default meta;
