import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts } from '@/shared/ui/storybook/story';
import { InfoTransform } from '../InfoTransform';

/** 값 여러 개를 나란히 보여 주는 요약 — 점수 · 증감 화살표 · 툴팁 */
const meta = {
  title: 'sharedUI/Info/InfoTransform',
  component: InfoTransform,
  args: {
    type: 'col',
    mark: { label: '건' },
    datas: [
      { title: '주문', score: '128', arrow: { value: 12, arrowType: true } },
      { title: '취소', score: '7', arrow: { value: 3, arrowType: false } },
      { title: { tit: '교환', sub: '(최근 30일)' }, score: '4' },
      { title: '문의', score: '15', tooltip: { title: '문의', text: '답변을 기다리는 문의 수입니다.' } },
    ],
  },
  argTypes: { type: opts('col', 'row', 'type1') },
  decorators: [
    (Story) => (
      <div style={{ minHeight: 220 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof InfoTransform>;
type Story = StoryObj<typeof meta>;

export const Col: Story = { name: '세로 (col)' };
export const RowType: Story = { name: '가로 (row)', args: { type: 'row' } };
export const Type1: Story = { name: 'type1', args: { type: 'type1' } };
/** hideIndex 순번에는 단위를 붙이지 않는다 */
export const HideMark: Story = { name: '일부 단위 숨김', args: { mark: { label: '건', hideIndex: [2, 3] } } };

export default meta;
