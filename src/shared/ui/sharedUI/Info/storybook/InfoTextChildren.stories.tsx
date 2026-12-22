import type { Meta, StoryObj } from '@storybook/react-vite';
import { InfoTextChildren, InfoTextLiClassName } from '../InfoTextChildren';

/** 안내 목록 틀 — li 를 직접 넣는다. 앞머리 "-" 는 InfoTextLiClassName 으로 */
const meta = {
  title: 'sharedUI/Info/InfoTextChildren',
  component: InfoTextChildren,
  args: {
    children: (
      <>
        <li className={InfoTextLiClassName}>배송은 2~3일 걸립니다.</li>
        <li className={InfoTextLiClassName}>주말에는 배송하지 않습니다.</li>
      </>
    ),
  },
  argTypes: { children: { control: false } },
} satisfies Meta<typeof InfoTextChildren>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };

export default meta;
