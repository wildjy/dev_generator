import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { opts, Row } from '@/shared/ui/storybook/story';
import { CloseButton } from '../CloseButton';

/** 닫기 · 뒤로 아이콘 버튼 */
const meta = {
  title: 'sharedUI/Button/CloseButton',
  component: CloseButton,
  args: { type: 'base', size: 'md', onClick: fn() },
  argTypes: { type: opts('base', 'back', 'backWhite'), size: opts('base', 'sm', 'md') },
} satisfies Meta<typeof CloseButton>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Sizes: Story = {
  name: '크기 (size)',
  render: (args) => (
    <Row>
      {(['sm', 'base', 'md'] as const).map((size) => (
        <CloseButton key={size} {...args} size={size} />
      ))}
    </Row>
  ),
};
export const Back: Story = { name: '뒤로', args: { type: 'back' } };
export const BackWhite: Story = {
  name: '뒤로 (어두운 바탕용)',
  args: { type: 'backWhite' },
  decorators: [
    (Story) => (
      <div style={{ padding: 16, background: '#333', width: 'fit-content' }}>
        <Story />
      </div>
    ),
  ],
};

export default meta;
