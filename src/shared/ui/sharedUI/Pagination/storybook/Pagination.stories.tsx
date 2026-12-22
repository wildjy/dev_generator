import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { Stateful } from '@/shared/ui/storybook/story';
import { Pagination } from '../Pagination';

/** 쪽 번호 — 지금 쪽을 가운데로 5개까지 보인다 */
const meta = {
  title: 'sharedUI/Pagination/Pagination',
  component: Pagination,
  args: { currentPage: 1, totalPages: 12, onPageChange: fn() },
  render: (args) => (
    <Stateful init={args.currentPage}>
      {(page, set) => (
        <Pagination
          {...args}
          currentPage={page}
          onPageChange={(p) => {
            set(p);
            args.onPageChange(p);
          }}
        />
      )}
    </Stateful>
  ),
} satisfies Meta<typeof Pagination>;
type Story = StoryObj<typeof meta>;

export const First: Story = { name: '첫 쪽' };
export const Middle: Story = { name: '가운데', args: { currentPage: 6 } };
export const Last: Story = { name: '마지막 쪽', args: { currentPage: 12 } };
export const Few: Story = { name: '쪽이 적을 때', args: { totalPages: 3 } };

export default meta;
