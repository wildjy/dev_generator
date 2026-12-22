import type { Meta, StoryObj } from '@storybook/react-vite';
import CustomRadio from '../CustomRadio';

/** 버튼 모양 라디오 묶음. Radio 의 value 가 input 의 id 로도 쓰이므로 화면 안에서 겹치지 않게 한다 */
const meta = {
  title: 'sharedUI/Input/CustomRadio',
  component: CustomRadio,
  argTypes: { children: { control: false } },
} satisfies Meta<typeof CustomRadio>;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: '기본',
  render: () => (
    <CustomRadio>
      <CustomRadio.Radio name="period" value="period-day" label="일" defaultChecked />
      <CustomRadio.Radio name="period" value="period-week" label="주" />
      <CustomRadio.Radio name="period" value="period-month" label="월" />
    </CustomRadio>
  ),
};
export const Disabled: Story = {
  name: '일부 사용 안 함',
  render: () => (
    <CustomRadio>
      <CustomRadio.Radio name="period2" value="period2-day" label="일" defaultChecked />
      <CustomRadio.Radio name="period2" value="period2-year" label="연" disabled />
    </CustomRadio>
  ),
};

export default meta;
