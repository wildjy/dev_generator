import type { Meta, StoryObj } from '@storybook/react-vite';
import { Error } from '../Error';

/** 오류 화면 — 제목 · 설명 · 이동 버튼 */
const meta = {
  title: 'sharedUI/NoData/Error',
  component: Error,
  args: { message: { title: '페이지를 찾을 수 없습니다', sub: '주소를 다시 확인하세요.' } },
  argTypes: { children: { control: false } },
} satisfies Meta<typeof Error>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const WithButton: Story = { name: '이동 버튼', args: { button: { mode: 'primary', href: '#/', label: '처음으로' } } };

export default meta;
