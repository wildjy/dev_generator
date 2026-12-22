import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { framed, Stateful } from '@/shared/ui/storybook/story';
import { ToolButton } from '../buttons';
import { Modal } from '../Modal';

/** 팝업 (sharedUI LayerPopup 래퍼) — X · ESC · 바깥 클릭 · 아래 버튼으로 닫는다 */
const meta = {
  title: 'kit/레이아웃/Modal',
  component: Modal,
  args: { open: true, onClose: fn(), title: '프로젝트 설정', desc: '모든 단계에 같이 쓰입니다.', children: '팝업 내용' },
  argTypes: { desc: { control: 'text' }, children: { control: 'text' }, footer: { control: false } },
  parameters: framed(420),
  render: (args) => (
    <Stateful init={args.open}>
      {(open, set) => (
        <>
          <ToolButton onClick={() => set(true)}>팝업 열기</ToolButton>
          <Modal
            {...args}
            open={open}
            onClose={() => {
              set(false);
              args.onClose();
            }}
          />
        </>
      )}
    </Stateful>
  ),
} satisfies Meta<typeof Modal>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Closed: Story = { name: '닫힌 상태에서 열기', args: { open: false } };
export const Footer: Story = {
  name: '아래 버튼 바꾸기',
  args: {
    footer: (
      <>
        <ToolButton>취소</ToolButton>
        <ToolButton mode="primary">저장</ToolButton>
      </>
    ),
  },
};
export const LongBody: Story = { name: '긴 내용 (안에서 스크롤)', args: { children: Array.from({ length: 40 }, (_, i) => <p key={i}>{i + 1}번째 줄</p>) } };

export default meta;
