import type { Meta, StoryObj } from '@storybook/react-vite';
import { Box, framed } from '@/shared/ui/storybook/story';
import { ScrollProvider } from '../Provider/ScrollProvider';
import { ScrollFloating } from '../ScrollFloating';

/** 모바일에서만 보이는 떠 있는 버튼 자리 (ScrollProvider 안에서). direction 이면 내리는 동안 숨는다 */
const meta = {
  title: 'sharedUI/Layout/ScrollFloating',
  component: ScrollFloating,
  args: { children: <Box style={{ background: '#0069e2', color: '#fff' }}>버튼</Box> },
  argTypes: { children: { control: false } },
  parameters: { layout: 'fullscreen', ...framed(400) },
  decorators: [
    (Story) => (
      <ScrollProvider>
        <Story />
        <Box style={{ height: '300vh' }}>위아래로 스크롤해 보세요.</Box>
      </ScrollProvider>
    ),
  ],
} satisfies Meta<typeof ScrollFloating>;
type Story = StoryObj<typeof meta>;

export const Right: Story = { name: '오른쪽', globals: { viewport: { value: 'mobile' } } };
export const Left: Story = { name: '왼쪽', args: { align: 'left' }, globals: { viewport: { value: 'mobile' } } };

export default meta;
