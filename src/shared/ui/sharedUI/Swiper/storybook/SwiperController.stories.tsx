import type { Meta, StoryObj } from '@storybook/react-vite';
import { SwiperController } from '../SwiperController';

/** 넘기기 조작부 (화살표 · 쪽 표시 자리) — SwiperSlider 가 안에서 쓴다. 따로 쓰면 눌러도 넘어가지 않는다 */
const meta = {
  title: 'sharedUI/Swiper/SwiperController',
  component: SwiperController,
  args: { id: 'controller', controller: { show: true, type: 'default' }, arrow: { show: true } },
  decorators: [
    (Story) => (
      <div style={{ position: 'relative', minHeight: 80 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SwiperController>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '양옆 화살표 (default)' };
export const Fraction: Story = { name: '아래 줄 (fraction)', args: { id: 'controller-fraction', controller: { show: true, type: 'fraction' } } };

export default meta;
