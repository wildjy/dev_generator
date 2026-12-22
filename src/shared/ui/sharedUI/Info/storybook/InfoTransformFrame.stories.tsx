import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts } from '@/shared/ui/storybook/story';
import { InfoTransformFrame } from '../InfoTransformFrame';
import { InfoTransformItem } from '../InfoTransformItem';

/** InfoTransformItem 을 나란히 담는 틀 — 종류(type)가 안쪽 항목 모양도 정한다 */
const meta = {
  title: 'sharedUI/Info/InfoTransformFrame',
  component: InfoTransformFrame,
  args: {
    type: 'rec',
    children: [
      <InfoTransformItem key="1" title="주문" value="128건" />,
      <InfoTransformItem key="2" title="취소" value="7건" />,
      <InfoTransformItem key="3" title="문의" value="15건" />,
    ],
  },
  argTypes: { type: opts('rec', 'rec1', 'recBg', 'recLine', 'recCustom'), children: { control: false } },
} satisfies Meta<typeof InfoTransformFrame>;
type Story = StoryObj<typeof meta>;

export const Rec: Story = { name: '카드 (rec)' };
export const Rec1: Story = { name: '점선 구분 (rec1)', args: { type: 'rec1' } };
export const RecBg: Story = { name: '바탕색 (recBg)', args: { type: 'recBg' } };
export const RecLine: Story = { name: '테두리 + 점선 (recLine)', args: { type: 'recLine' } };
export const RecCustom: Story = { name: '직접 꾸미기 (recCustom)', args: { type: 'recCustom' } };

export default meta;
