/** 작업 단계 이동 — 위쪽 단계 줄(StepNav)과 실행 버튼 옆 이전 · 다음 단계(PrevStepLink · NextStepLink). 순서는 shared/config/steps */
import { Fragment } from 'react';
import { cva } from 'class-variance-authority';
import { menuHref } from '@/shared/config/storage';
import { WORK_STEPS, type WorkStep } from '@/shared/config/steps';
import { save } from '@/shared/lib/io';
import { ButtonLink } from '../sharedUI/Button';
import { cn } from '../sharedUI/common/cn';
import { Icon, IconLabel } from '../sharedUI/Icon/Icon';
import { buttonScaleVariants, ToolLink } from './buttons';

/** 단계 줄의 한 칸 — 지금 화면은 파란 바탕 */
export const stepLinkVariants = cva(
  'w-auto h-8 min-w-0 grow-0 shrink-0 gap-1 whitespace-nowrap rounded-full border px-2 text-xs font-md leading-none no-underline sm:h-8 sm:text-xs md:h-8 md:w-auto md:min-w-0 md:gap-1.5 md:px-3 md:text-sm lg:text-sm',
  {
    variants: {
      active: {
        true: 'border-blue-800 bg-blue-800 text-white',
        false: 'border-grayBlue-200 bg-white text-gray-700 hover:border-blue-800 hover:text-blue-800',
      },
    },
    defaultVariants: { active: false },
  },
);

interface StepProps {
  /** 지금 화면의 메뉴 id */
  current: string;
  /** 지금 화면의 API 키(apiItemKey) — 1단계 쌓기 목록에 있을 때만 */
  apiKey?: string | null;
}

/** 지금 API 를 그 화면에 넘긴다 — 어떤 API 인지만. 테스트 값 등 단계마다 뜻이 다른 값은 옮기지 않는다 */
const carry = (to: WorkStep, apiKey?: string | null) => apiKey && save(to.pickKey, apiKey);

/**
 * 단계 줄 — 1 API 연동 › API 테스트 › 2 상태 · 폼 › 3 UI 컴포넌트 › 4 페이지 조립. 다섯 화면 모두 툴바 맨 위 같은 자리 (PageToolbar 의 nav). 모바일은 화살표를 빼 360px 에서도 한 줄에 들어간다.
 * 지금 API 를 들고 간다. 받는 화면이 다른 API 를 하던 중이면 그 입력은 API 별로 보관된다 (shared/lib/drafts).
 */
export function StepNav({ current, apiKey }: StepProps) {
  return (
    <nav aria-label="작업 단계" className="flex w-full items-center gap-1 md:gap-1.5">
      {WORK_STEPS.map((s, i) => {
        const on = s.id === current;
        return (
          <Fragment key={s.id}>
            {i > 0 && <Icon name="right" size="xs" addClass="hidden shrink-0 text-gray-400 md:block" />}
            <ButtonLink
              tag="a"
              mode="text"
              href={menuHref(s.id)}
              aria-current={on ? 'step' : undefined}
              aria-label={`${s.no ? `${s.no}단계 ` : ''}${s.label}`}
              onClick={() => !on && carry(s, apiKey)}
              addClass={stepLinkVariants({ active: on })}
            >
              {s.no && <b>{s.no}</b>}
              <span className="md:hidden">{s.short}</span>
              <span className="hidden md:inline">{s.label}</span>
            </ButtonLink>
          </Fragment>
        );
      })}
    </nav>
  );
}

const actionLink = cn(buttonScaleVariants({ scale: 'lg' }), 'shrink-0 whitespace-nowrap');

/** 이전 단계 버튼 — 실행 버튼 왼쪽에 늘. 지금 API 를 들고 간다. 첫 단계면 그리지 않는다 */
export function PrevStepLink({ current, apiKey }: StepProps) {
  const prev = WORK_STEPS[WORK_STEPS.findIndex((s) => s.id === current) - 1];
  if (!prev) return null;
  return (
    <ToolLink href={menuHref(prev.id)} title={`이전 단계: ${prev.label}`} aria-label={`이전 단계: ${prev.label}`} onClick={() => carry(prev, apiKey)} addClass={actionLink}>
      <span className="inline-flex items-center gap-1.5">
        <Icon name="arrow" addClass="rotate-180" />
        이전 단계
      </span>
    </ToolLink>
  );
}

/** 다음 단계 버튼 — 출력 · 테스트 실행을 마친 뒤 실행 버튼 오른쪽에. 지금 API 를 들고 간다. 마지막 단계면 그리지 않는다 */
export function NextStepLink({ current, apiKey, addClass }: StepProps & { addClass?: string }) {
  const next = WORK_STEPS[WORK_STEPS.findIndex((s) => s.id === current) + 1];
  if (!next) return null;
  return (
    <ToolLink mode="tertiary" href={menuHref(next.id)} onClick={() => carry(next, apiKey)} addClass={cn(actionLink, addClass)}>
      <IconLabel icon="arrow">{`다음 단계: ${next.label}`}</IconLabel>
    </ToolLink>
  );
}
