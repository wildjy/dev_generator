import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { framed, opts, Stateful } from '@/shared/ui/storybook/story';
import { Button } from '../../Button/Button';
import BottomSheet from '../BottomSheet';

/** 아래에서 올라오는 시트. outClose 면 바깥을 눌러 닫는다 */
const meta = {
  title: 'sharedUI/LayerPopup/BottomSheet',
  component: BottomSheet,
  args: { isOpen: true, OpenEvent: fn(), outClose: true, dimm: true, close: true, lines: 1, children: null },
  argTypes: { type: opts('base', 'full'), align: opts('left', 'center', 'right'), round: opts('base', 'sm', 'md', 'xl'), children: { control: false }, lines: { description: '(스토리용) 본문 줄 수' } },
  parameters: framed(420),
  render: ({ lines, ...args }) => (
    <Stateful init={!!args.isOpen}>
      {(open, set) => (
        <>
          <Button size="sm" onClick={() => set(true)}>열기</Button>
          <BottomSheet
            {...args}
            isOpen={open}
            OpenEvent={() => {
              set(false);
              args.OpenEvent?.();
            }}
          >
            <BottomSheet.Header>
              <b>주문을 취소할까요?</b>
            </BottomSheet.Header>
            <BottomSheet.Body>
              {Array.from({ length: lines }, (_, i) => (
                <p key={i}>취소한 주문은 되돌릴 수 없습니다.</p>
              ))}
            </BottomSheet.Body>
            <BottomSheet.Footer>
              <div style={{ marginTop: 16 }}>
                <Button size="sm" onClick={() => set(false)}>확인</Button>
              </div>
            </BottomSheet.Footer>
          </BottomSheet>
        </>
      )}
    </Stateful>
  ),
} satisfies Meta<React.ComponentProps<typeof BottomSheet> & { lines: number }>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Closed: Story = { name: '닫힌 상태에서 열기', args: { isOpen: false } };
export const NoDimm: Story = { name: '뒤 가림 없이', args: { dimm: false } };
export const FullType: Story = { name: '전체 (full)', args: { type: 'full' } };
export const LongBody: Story = { name: '긴 내용', args: { lines: 40 } };

export default meta;
