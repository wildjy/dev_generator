import type { Meta, StoryObj } from '@storybook/react-vite';
import { framed, opts, Stateful } from '@/shared/ui/storybook/story';
import { Button } from '../../Button/Button';
import { ToastPopup } from '../ToastPopup';

/** 아래에 잠깐 뜨는 알림 — 4.5초 뒤 setToast(false) 로 스스로 닫는다. 문장은 "message[0]가 message[1] 되었습니다." */
const meta = {
  title: 'sharedUI/ToastPopup/ToastPopup',
  component: ToastPopup,
  args: { isActive: true, setToast: () => {}, message: ['장바구니', '저장'] },
  argTypes: { size: opts('base', 'sm'), align: opts('left', 'center', 'right'), setToast: { control: false }, children: { control: false } },
  parameters: framed(240),
  render: (args) => (
    <Stateful init={!!args.isActive}>
      {(on, set) => (
        <>
          <Button size="sm" onClick={() => set(true)}>알림 띄우기</Button>
          <ToastPopup {...args} isActive={on} setToast={(v) => set(typeof v === 'function' ? v(on) : v)} />
        </>
      )}
    </Stateful>
  ),
} satisfies Meta<typeof ToastPopup>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Child: Story = { name: '글 직접 쓰기 (child)', args: { child: true, children: '주문을 취소했습니다.' } };
export const Small: Story = { name: '작게 (sm)', args: { size: 'sm' } };

export default meta;
