import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts } from '@/shared/ui/storybook/story';
import { NextStepLink, PrevStepLink, StepNav } from '../StepNav';

/** 작업 단계 줄 — 네 작업 화면의 툴바 맨 위. NextStepLink 는 출력 · 실행을 마친 뒤 실행 버튼 오른쪽에 */
const meta = {
  title: 'kit/레이아웃/StepNav',
  component: StepNav,
  args: { current: 'api-query' },
  argTypes: { current: opts('api-query', 'api-test', 'state', 'component') },
} satisfies Meta<typeof StepNav>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
/** 모바일은 짧은 이름 */
export const Mobile: Story = { name: '모바일', globals: { viewport: { value: 'mobile' } } };
export const Next: Story = { name: '다음 단계 버튼 (NextStepLink)', render: (args) => <NextStepLink {...args} /> };
export const Prev: Story = { name: '이전 단계 버튼 (PrevStepLink)', args: { current: 'state' }, render: (args) => <PrevStepLink {...args} /> };

export default meta;
