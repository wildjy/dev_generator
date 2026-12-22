import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { opts } from '@/shared/ui/storybook/story';
import { RemoveButton } from '../IconButton';

/** 행 ✕ 버튼 (빼기 · 삭제 · 닫기) */
const meta = {
  title: 'sharedUI/Button/RemoveButton',
  component: RemoveButton,
  args: { title: '삭제', onClick: fn() },
  argTypes: { size: opts('sm', 'md') },
} satisfies Meta<typeof RemoveButton>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Medium: Story = { name: '손가락용 (md)', args: { size: 'md', title: '목록에서 빼기' } };

export default meta;
