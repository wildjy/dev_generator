import type { Meta, StoryObj } from '@storybook/react-vite';
import { TextArea } from '../TextArea';

/** 여러 줄 입력 — 세로로 크기를 바꿀 수 있다 */
const meta = {
  title: 'sharedUI/Input/TextArea',
  component: TextArea,
  args: { rows: 4, placeholder: '설명을 적으세요', 'aria-label': '설명' },
} satisfies Meta<typeof TextArea>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Mono: Story = { name: '코드 (mono)', args: { mono: true, defaultValue: '{\n  "id": 1,\n  "name": "키보드"\n}' } };

export default meta;
