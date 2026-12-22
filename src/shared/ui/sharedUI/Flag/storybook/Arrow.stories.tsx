import type { Meta, StoryObj } from '@storybook/react-vite';
import { Arrow } from '../Arrow';

/** 오름(빨강 ▲) · 내림(파랑 ▼) 표시 */
const meta = {
  title: 'sharedUI/Flag/Arrow',
  component: Arrow,
  args: { type: true },
  argTypes: { type: { control: 'boolean' } },
} satisfies Meta<typeof Arrow>;
type Story = StoryObj<typeof meta>;

export const Up: Story = { name: '오름' };
export const Down: Story = { name: '내림', args: { type: false } };

export default meta;
