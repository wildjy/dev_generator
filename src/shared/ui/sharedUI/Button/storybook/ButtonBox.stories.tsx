import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts } from '@/shared/ui/storybook/story';
import { Button } from '../Button';
import { ButtonBox } from '../ButtonBox';

/** 버튼 묶음 — 위 여백과 정렬 */
const meta = {
  title: 'sharedUI/Button/ButtonBox',
  component: ButtonBox,
  args: {
    align: 'center',
    children: (
      <>
        <Button size="sm" mode="tertiary">취소</Button>
        <Button size="sm">저장</Button>
      </>
    ),
  },
  argTypes: { align: opts('left', 'center', 'right'), children: { control: false } },
} satisfies Meta<typeof ButtonBox>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '가운데' };
export const Left: Story = { name: '왼쪽', args: { align: 'left' } };
export const Right: Story = { name: '오른쪽', args: { align: 'right' } };

export default meta;
