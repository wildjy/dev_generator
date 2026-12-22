import type { Meta, StoryObj } from '@storybook/react-vite';
import { Box, opts } from '@/shared/ui/storybook/story';
import { Between } from '../Between';

/** 양쪽 정렬 — 종류에 따라 모바일과 넓은 화면의 정렬이 다르다 */
const meta = {
  title: 'sharedUI/Layout/Between',
  component: Between,
  args: { type: 'default', children: [<Box key="1">왼쪽</Box>, <Box key="2">오른쪽</Box>] },
  argTypes: { type: opts('default', 'left', 'right', 'mLeft', 'mRight'), children: { control: false } },
} satisfies Meta<typeof Between>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '양쪽' };
export const Left: Story = { name: '넓은 화면 왼쪽 (left)', args: { type: 'left' } };
export const Right: Story = { name: '넓은 화면 오른쪽 (right)', args: { type: 'right' } };
export const MobileLeft: Story = { name: '모바일 왼쪽 (mLeft)', args: { type: 'mLeft' }, globals: { viewport: { value: 'mobile' } } };
export const MobileRight: Story = { name: '모바일 오른쪽 (mRight)', args: { type: 'mRight' }, globals: { viewport: { value: 'mobile' } } };

export default meta;
