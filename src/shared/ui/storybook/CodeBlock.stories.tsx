import type { Meta, StoryObj } from '@storybook/react-vite';
import { CodeBlock } from '../CodeBlock';

/** 줄 번호가 있는 TS · TSX 코드 보기 (외부 라이브러리 없이 색 구분) */
const meta = {
  title: '공통/CodeBlock',
  component: CodeBlock,
  args: {
    code: `import apiClient from '@/shared/api';

/** 상품 목록 조회 */
export interface Product {
  id: number;
  name: string;
}

export const fetchProducts = async (page = 1) => {
  return apiClient.get('products', { searchParams: { page } }).json<Product[]>();
};`,
  },
} satisfies Meta<typeof CodeBlock>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };

/** 긴 줄은 줄바꿈 없이 가로로 스크롤된다 */
export const LongLine: Story = {
  name: '긴 줄',
  args: { code: `const url = '${'https://api.example.com/v1/products/'.repeat(8)}';` },
};

export default meta;
