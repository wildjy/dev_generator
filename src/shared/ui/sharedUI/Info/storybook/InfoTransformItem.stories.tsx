import type { Meta, StoryObj } from '@storybook/react-vite';
import { InfoTransformFrame } from '../InfoTransformFrame';
import { InfoTransformItem } from '../InfoTransformItem';

/** 요약 항목 하나 — InfoTransformFrame 안에서만 쓸 수 있다 */
const meta = {
  title: 'sharedUI/Info/InfoTransformItem',
  component: InfoTransformItem,
  args: { title: '이번 달 주문', value: '128건' },
  argTypes: { title: { control: 'text' }, value: { control: 'text' }, text: { control: 'text' }, contents: { control: false } },
  decorators: [
    (Story) => (
      <div style={{ minHeight: 240, maxWidth: 360 }}>
        <InfoTransformFrame type="rec">
          <Story />
        </InfoTransformFrame>
      </div>
    ),
  ],
} satisfies Meta<typeof InfoTransformItem>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const WithArrow: Story = { name: '증감 · 설명', args: { text: '지난달보다', arrow: { value: 12, arrowType: true } } };
export const WithLink: Story = { name: '링크', args: { url: '#/' } };
export const WithTooltip: Story = { name: '툴팁', args: { tooltip: { show: true, data: { title: '주문 수', text: '취소한 주문은 빼고 셉니다.' } } } };

export default meta;
