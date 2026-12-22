import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { opts } from '@/shared/ui/storybook/story';
import { DropDown } from '../DropDown';

/** 드롭다운 — 방향키 · Enter · ESC 로도 고른다. value 를 주지 않아도 고른 값을 스스로 기억한다 */
const meta = {
  title: 'sharedUI/DropDown/DropDown',
  component: DropDown,
  args: {
    label: '정렬을 고르세요',
    type: 'base',
    size: 'md',
    align: 'left',
    onChange: fn(),
    options: [
      { value: 'new', label: '최신순' },
      { value: 'low', label: '낮은 가격순' },
      { value: 'high', label: '높은 가격순' },
      { value: 'review', label: '후기순 (준비 중)', disabled: true },
    ],
  },
  argTypes: {
    type: opts('base', 'shadow', 'ghost', 'ghostShadow', 'check'),
    size: opts('sm', 'md', 'lg'),
    align: opts('left', 'center'),
    dropAlign: opts('left', 'right'),
    icon: opts('base', 'report'),
    children: { control: false },
  },
  decorators: [
    (Story) => (
      <div style={{ minHeight: 240, maxWidth: 320 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof DropDown>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Selected: Story = { name: '고른 상태', args: { value: 'low' } };
export const Check: Story = { name: '체크 표시 (check)', args: { type: 'check', value: 'new' } };
export const Shadow: Story = { name: '그림자 (shadow)', args: { type: 'shadow' } };
export const Small: Story = { name: '작게 (sm)', args: { size: 'sm' } };
export const Disabled: Story = { name: '사용 안 함', args: { disabled: true } };
/** 모바일에서 아래에서 올라오는 시트로 연다 */
export const Layer: Story = { name: '모바일 시트 (layer)', args: { layer: true }, globals: { viewport: { value: 'mobile' } } };

export default meta;
