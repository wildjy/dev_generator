import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { opts, Row } from '@/shared/ui/storybook/story';
import { ICON_NAMES } from '../../Icon/Icon';
import { IconButton } from '../IconButton';

/** 아이콘만 있는 버튼. label 이 title · aria-label 이 되므로 꼭 준다 */
const meta = {
  title: 'sharedUI/Button/IconButton',
  component: IconButton,
  args: { icon: 'book', label: '사용 가이드', onClick: fn() },
  argTypes: { icon: opts(...ICON_NAMES), size: opts('sm', 'md'), tone: opts('plain', 'danger', 'outline') },
} satisfies Meta<typeof IconButton>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };

export const Variants: Story = {
  name: '크기 · 색',
  render: (args) => (
    <Row>
      {(['sm', 'md'] as const).flatMap((size) =>
        (['plain', 'danger', 'outline'] as const).map((tone) => <IconButton key={size + tone} {...args} size={size} tone={tone} label={`${size} ${tone}`} />),
      )}
    </Row>
  ),
};

export const Disabled: Story = { name: '사용 안 함', args: { disabled: true } };

export default meta;
