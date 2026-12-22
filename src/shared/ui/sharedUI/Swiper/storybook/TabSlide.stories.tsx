import type { Meta, StoryObj } from '@storybook/react-vite';
import { Row } from '@/shared/ui/storybook/story';
import TabSlide from '../TabSlide';

/** 탭 링크 하나 */
const meta = {
  title: 'sharedUI/Swiper/TabSlide',
  component: TabSlide,
  args: { slide: { title: '전자제품', url: '#/', active: 'active' } },
  decorators: [
    (Story) => (
      <Row>
        <Story />
      </Row>
    ),
  ],
} satisfies Meta<typeof TabSlide>;
type Story = StoryObj<typeof meta>;

export const Active: Story = { name: '고른 탭' };
export const Inactive: Story = { name: '아닌 탭', args: { slide: { title: '가구', url: '#/' } } };

export default meta;
