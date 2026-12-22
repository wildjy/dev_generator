import type { Meta, StoryObj } from '@storybook/react-vite';
import { Box } from '@/shared/ui/storybook/story';
import { ContFull } from '../ContFull';

/** 모바일에서 좌우 여백 밖까지 넓히는 상자 — 여백(24px)이 있는 부모 안에서 쓴다 */
const meta = {
  title: 'sharedUI/Layout/ContFull',
  component: ContFull,
  args: { children: <Box>화면 끝까지</Box> },
  argTypes: { children: { control: false } },
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div style={{ padding: 24 }}>
        <Box>보통 너비</Box>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ContFull>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Mobile: Story = { name: '모바일', globals: { viewport: { value: 'mobile' } } };

export default meta;
