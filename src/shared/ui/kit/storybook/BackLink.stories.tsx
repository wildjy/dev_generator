import type { Meta, StoryObj } from '@storybook/react-vite';
import { BackLink } from '../buttons';

/** "← 이전 화면" — 지나온 기록의 직전 화면으로 (앱이 기억, 기록이 없으면 API 연동) */
const meta = {
  title: 'kit/버튼/BackLink',
  component: BackLink,
} satisfies Meta<typeof BackLink>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };

export default meta;
