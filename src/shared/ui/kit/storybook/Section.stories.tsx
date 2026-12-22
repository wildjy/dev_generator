import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts } from '@/shared/ui/storybook/story';
import { ToolButton } from '../buttons';
import { Field, Input } from '../inputs';
import { Section } from '../layout';

/** 입력 섹션 카드 — 왼쪽 색 띠 · 번호 배지 · 색 머리말 */
const meta = {
  title: 'kit/레이아웃/Section',
  component: Section,
  args: {
    step: 1,
    title: '주소',
    sub: '필수',
    desc: '요청 주소를 붙여 넣으면 경로와 쿼리를 나눠 줍니다.',
    children: (
      <Field label="URL">
        <Input addId="section-url" label="https://api.example.com/v1/products" />
      </Field>
    ),
  },
  argTypes: {
    tone: opts('blue', 'violet', 'teal', 'amber', 'green', 'gray', 'rose'),
    sub: { control: 'text' },
    desc: { control: 'text' },
    aside: { control: false },
    children: { control: false },
  },
} satisfies Meta<typeof Section>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Aside: Story = { name: '머리에 버튼', args: { tone: 'teal', aside: <ToolButton>URL 분석</ToolButton> } };
export const TitleOnly: Story = { name: '제목만', args: { step: undefined, sub: undefined, desc: undefined, tone: 'gray' } };

export default meta;
