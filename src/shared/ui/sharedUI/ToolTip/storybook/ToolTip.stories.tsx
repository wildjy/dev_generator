import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { opts } from '@/shared/ui/storybook/story';
import { ToolTip } from '../ToolTip';
import { ToolTipTexts } from '../ToolTipTexts';

/** 물음표 버튼을 누르면 뜨는 설명 — 모바일은 화면 가운데에 뜬다 */
const meta = {
  title: 'sharedUI/ToolTip/ToolTip',
  component: ToolTip,
  args: { isOpen: true, align: 'left', onClick: fn(), children: <ToolTipTexts title="재고" text="지금 바로 보낼 수 있는 수량입니다." /> },
  argTypes: { type: opts('base', 'layer'), align: opts('left', 'center', 'right'), icon: opts('base'), children: { control: false } },
  decorators: [
    (Story) => (
      <div style={{ minHeight: 160, display: 'flex', justifyContent: 'center' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ToolTip>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본 (열림)' };
export const Closed: Story = { name: '닫힘', args: { isOpen: false } };
export const Center: Story = { name: '가운데 맞춤', args: { align: 'center' } };
export const Right: Story = { name: '오른쪽 맞춤', args: { align: 'right' } };
export const NoClose: Story = { name: '닫기 버튼 없이', args: { close: false } };

export default meta;
