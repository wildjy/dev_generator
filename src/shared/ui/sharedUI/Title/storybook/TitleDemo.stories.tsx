import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts, Stack } from '@/shared/ui/storybook/story';
import Title from '../TitleDemo';

const BOLDS = ['thin', 'light', 'normal', 'md', 'semi', 'bold'] as const;

/** 크기 · 굵기 · 색을 고르는 제목 (h2) */
const meta = {
  title: 'sharedUI/Title/TitleDemo',
  component: Title,
  args: { title: '주문 내역', size: 'md', bold: 'normal', color: 'base' },
  argTypes: { mode: opts('base', 'line', 'number'), size: opts('sm', 'md', 'lg'), color: opts('base', 'red', 'blue'), bold: opts(...BOLDS) },
} satisfies Meta<typeof Title>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Blue: Story = { name: '파랑', args: { color: 'blue', bold: 'bold' } };
export const Bolds: Story = {
  name: '굵기 (bold)',
  render: (args) => (
    <Stack>
      {BOLDS.map((bold) => (
        <Title key={bold} {...args} bold={bold} title={bold} />
      ))}
    </Stack>
  ),
};

export default meta;
