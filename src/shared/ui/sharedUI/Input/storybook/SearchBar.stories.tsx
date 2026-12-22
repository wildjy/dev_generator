import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { SearchBar } from '../SearchBar';

/** 검색창 — 돋보기 버튼을 누르면 onSearch (빈 값이면 부르지 않는다) */
const meta = {
  title: 'sharedUI/Input/SearchBar',
  component: SearchBar,
  args: { addId: 'search', label: '상품 검색', placeholder: '상품 이름을 입력하세요', onSearch: fn() },
} satisfies Meta<typeof SearchBar>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const NoButton: Story = { name: '버튼 없이 (focus)', args: { addId: 'search-focus', focus: true } };
export const Disabled: Story = { name: '사용 안 함', args: { addId: 'search-disabled', disabled: true } };

export default meta;
