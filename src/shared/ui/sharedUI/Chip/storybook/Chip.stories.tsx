import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { opts, Row } from '@/shared/ui/storybook/story';
import { Chip } from '../Chip';

const TYPES = ['filter', 'thema', 'private'] as const;

/** 고르기 칩 — 고른 상태는 isActive */
const meta = {
  title: 'sharedUI/Chip/Chip',
  component: Chip,
  args: { type: 'filter', title: '최신순', isActive: false, onClick: fn() },
  argTypes: { type: opts(...TYPES) },
} satisfies Meta<typeof Chip>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Types: Story = {
  name: '종류 · 고른 상태',
  render: (args) => (
    <Row>
      {TYPES.flatMap((type) => [false, true].map((on) => <Chip key={type + on} {...args} type={type} isActive={on} title={on ? `${type} (고름)` : type} />))}
    </Row>
  ),
};

export default meta;
