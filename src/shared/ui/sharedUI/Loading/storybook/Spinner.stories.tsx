import type { Meta, StoryObj } from '@storybook/react-vite';
import { Spinner } from '../Spinner';

/** 돌아가는 불러오기 표시 — 크기는 Tailwind 숫자(width="8" → w-8)나 addClass 로 준다 */
const meta = {
  title: 'sharedUI/Loading/Spinner',
  component: Spinner,
  args: { addClass: 'w-8 h-8' },
} satisfies Meta<typeof Spinner>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Large: Story = { name: '크게', args: { addClass: 'w-16 h-16' } };

export default meta;
