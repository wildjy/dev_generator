import type { Meta, StoryObj } from '@storybook/react-vite';
import { Row, Stack } from '@/shared/ui/storybook/story';
import { InBadge, MethodPill } from '../badges';
import { Section } from '../layout';
import { type ParamIn, SECTION_TONE, type SectionTone } from '../tone';

/** 색 규칙 (tone.ts) — 같은 뜻에는 화면 어디서나 같은 색을 쓴다 */
const meta = { title: 'kit/색 규칙' } satisfies Meta;
type Story = StoryObj<typeof meta>;

export const Methods: Story = {
  name: '메서드',
  render: () => (
    <Row>
      {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => (
        <MethodPill key={m} method={m} />
      ))}
    </Row>
  ),
};
export const Params: Story = {
  name: '파라미터 위치',
  render: () => (
    <Row>
      {(['path', 'query', 'body'] satisfies ParamIn[]).map((p) => (
        <InBadge key={p} where={p} />
      ))}
    </Row>
  ),
};
export const Sections: Story = {
  name: '섹션',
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
