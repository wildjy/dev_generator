import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { opts } from '@/shared/ui/storybook/story';
import { IconLabel } from '../../sharedUI/Icon/Icon';
import { PrimaryButton } from '../buttons';

/** 주요 실행 버튼 — 부모 넓이를 가득 채운다 */
const meta = {
  title: 'kit/버튼/PrimaryButton',
  component: PrimaryButton,
  args: { children: '출력', onClick: fn() },
  argTypes: { scale: opts('auto', 'lg') },
} satisfies Meta<typeof PrimaryButton>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };

export const Large: Story = { name: '아래 고정 줄용 (lg)', args: { scale: 'lg', children: <IconLabel icon="arrow">테스트 실행</IconLabel> } };

export const Disabled: Story = { name: '사용 안 함', args: { disabled: true } };

export default meta;
