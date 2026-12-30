import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts, Stack } from '@/shared/ui/storybook/story';
import { Button } from '../../Button/Button';
import { TextInput } from '../../Input/TextInput';
import { Field } from '../../Input/Field';
import { Section, SECTION_TONE, type SectionTone } from '../Section';

/** 입력 섹션 카드 — 왼쪽 색 띠 · 번호 배지 · 색 머리말 */
const meta = {
  title: 'sharedUI/Layout/Section',
  component: Section,
  args: {
    step: 1,
    title: '주소',
    sub: '필수',
    desc: '요청 주소를 붙여 넣으면 경로와 쿼리를 나눠 줍니다.',
    children: (
      <Field label="URL">
        <TextInput size="full" addId="section-url" label="https://api.example.com/v1/products" />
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
export const Aside: Story = { name: '머리에 버튼', args: { tone: 'teal', aside: <Button size="auto" mode="quarter">URL 분석</Button> } };
export const TitleOnly: Story = { name: '제목만', args: { step: undefined, sub: undefined, desc: undefined, tone: 'gray' } };
/** 부모 높이를 채우고 넘치는 목록은 안에서 스크롤 — 옆 카드와 높이를 맞출 때 */
export const Fill: Story = {
  name: '높이 채우기 (fill)',
  render: () => (
    <div className="h-72">
      <Section fill step={2} title="메뉴" tone="teal">
        <ul className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
          {Array.from({ length: 20 }, (_, i) => (
            <li key={i} className="py-2 text-sm">항목 {i + 1}</li>
          ))}
        </ul>
      </Section>
    </div>
  ),
};
/** 색은 섹션 성격을 구분한다 — SECTION_TONE */
export const Tones: Story = {
  name: '색 (tone)',
  render: () => (
    <Stack>
      {(Object.keys(SECTION_TONE) as SectionTone[]).map((tone, i) => (
        <Section key={tone} step={i + 1} title={tone} tone={tone}>
          내용
        </Section>
      ))}
    </Stack>
  ),
};

export default meta;
