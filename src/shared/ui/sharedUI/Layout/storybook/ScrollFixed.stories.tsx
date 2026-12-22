import type { Meta, StoryObj } from '@storybook/react-vite';
import { Box, framed } from '@/shared/ui/storybook/story';
import { ScrollProvider } from '../Provider/ScrollProvider';
import { ScrollFixed } from '../ScrollFixed';

/** 일정 높이(200px, 태블릿 150px)를 넘겨 내리면 위에 붙는 줄 (ScrollProvider 안에서) */
const meta = {
  title: 'sharedUI/Layout/ScrollFixed',
  component: ScrollFixed,
  args: { fixHeight: 'h-14', top: 'top-0', children: <p style={{ padding: 16, background: '#0069e2', color: '#fff' }}>위에 붙는 줄</p> },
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
} satisfies Meta<typeof ScrollFixed>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };

export default meta;
