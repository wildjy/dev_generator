import type { Meta, StoryObj } from '@storybook/react-vite';
import { CopyButton } from '../CopyButton';

/** 복사 버튼 — 누르면 1.5초 동안 "복사됨 ✓"(실패하면 "복사 실패")을 보인다 */
const meta = {
  title: 'sharedUI/Button/CopyButton',
  component: CopyButton,
  args: { text: 'GET https://api.example.com/v1/products' },
} satisfies Meta<typeof CopyButton>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Label: Story = { name: '글자 바꾸기', args: { label: '코드 복사' } };
/** text 에 함수를 주면 누를 때 값을 만든다 */
export const Lazy: Story = { name: '누를 때 만들기', args: { text: () => new Date().toISOString(), label: '지금 시각 복사' } };

export default meta;
