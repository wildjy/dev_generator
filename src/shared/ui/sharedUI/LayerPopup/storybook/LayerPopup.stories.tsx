import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { framed, opts, Stateful } from '@/shared/ui/storybook/story';
import { Button } from '../../Button/Button';
import LayerPopup from '../LayerPopup';

/** 가운데 팝업 — 열리면 첫 요소로 초점을 옮기고 Tab 을 팝업 안에 가둔다. ESC 로 닫는다 (바깥 누르기는 outClose) */
const meta = {
  title: 'sharedUI/LayerPopup/LayerPopup',
  component: LayerPopup,
  args: { isOpen: true, OpenEvent: fn(), outClose: true, dimm: true, close: true, lines: 1, children: null },
  argTypes: { type: opts('base', 'plain', 'plainBottomSheet', 'full', 'scroll', 'absolute', 'bottomSheet'), align: opts('left', 'center', 'right'), round: opts('base', 'sm', 'md', 'xl'), children: { control: false }, lines: { description: '(스토리용) 본문 줄 수' } },
  parameters: framed(420),
  render: ({ lines, ...args }) => (
    <Stateful init={!!args.isOpen}>
      {(open, set) => (
        <>
          <Button size="sm" onClick={() => set(true)}>열기</Button>
          <LayerPopup
            {...args}
            isOpen={open}
            OpenEvent={() => {
              set(false);
              args.OpenEvent?.();
            }}
          >
            <LayerPopup.Header>
              <b>주문을 취소할까요?</b>
            </LayerPopup.Header>
            <LayerPopup.Body>
              {Array.from({ length: lines }, (_, i) => (
                <p key={i}>취소한 주문은 되돌릴 수 없습니다.</p>
              ))}
            </LayerPopup.Body>
            <LayerPopup.Footer>
              <div style={{ marginTop: 16 }}>
                <Button size="sm" onClick={() => set(false)}>확인</Button>
              </div>
            </LayerPopup.Footer>
          </LayerPopup>
        </>
      )}
    </Stateful>
  ),
} satisfies Meta<React.ComponentProps<typeof LayerPopup> & { lines: number }>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Closed: Story = { name: '닫힌 상태에서 열기', args: { isOpen: false } };
export const NoDimm: Story = { name: '뒤 가림 없이', args: { dimm: false } };
export const FullType: Story = { name: '모바일 전체 화면 (full)', args: { type: 'full' }, globals: { viewport: { value: 'mobile' } } };
export const Scroll: Story = { name: '긴 내용 (scroll)', args: { type: 'scroll', lines: 40 } };
export const Sheet: Story = { name: '모바일 아래 시트 (bottomSheet)', args: { type: 'bottomSheet' }, globals: { viewport: { value: 'mobile' } } };

export default meta;
