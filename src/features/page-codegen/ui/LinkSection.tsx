import { ButtonRuleEditor, type ComponentInput } from '@/entities/api';
import { ChipGroup, Field, Notice, Section, Toggle, ToolButton } from '@/shared/ui';
import { afterEditOf, asPopup, linkState, linkTo } from '../lib/plan';
import type { PageInput } from '../model/types';

/** ③ 연결 — 행을 누르면 · 등록 · 수정 · 삭제한 뒤 갈 곳, 함께 출력할 것 */
export function LinkSection({ value: v, onChange, onLink, onDetail }: { value: PageInput; onChange: (next: PageInput) => void; /** 행을 고른 상세로 이은 첫 화면 */ onLink: (main: ComponentInput) => void; /** 상세 화면을 고친다 (버튼 조건 — 3단계에도 저장) */ onDetail: (detail: ComponentInput) => void }) {
  const link = linkState(v);
  const target = v.detail?.api ?? v.edit?.source;
  const relinked = v.main?.api && target ? linkTo(v.main, target) : null;
  const popup = asPopup(v);
  const goal = afterEditOf(v);
  return (
    <Section step={3} title="연결" desc="페이지끼리 오가는 길과 함께 출력할 것입니다.">
      <div className="flex flex-col gap-4">
        {v.main && (v.detail || v.edit?.source) && (
          <Field label="행을 누르면">
            <div className="flex flex-col gap-1.5">
              <ChipGroup
                options={[
                  { value: 'page', label: v.detail ? '상세 페이지로 이동' : '수정 페이지로 이동' },
                  { value: 'popup', label: '레이어 팝업으로 열기', disabled: !link.on || !v.detail },
                ]}
                value={popup ? 'popup' : 'page'}
                onChange={(detailAs) => onChange({ ...v, detailAs })}
              />
              <Notice
                tone={link.on ? 'info' : 'warn'}
                items={
                  !link.on
                    ? [`목록 → ${v.detail ? '상세가' : '수정이'} 이어지지 않습니다: ${link.why}`]
                    : popup
                      ? [`목록 위에 sharedUI LayerPopup 으로 상세를 엽니다 (${v.main.detail!.field} 값을 넘김). 상세 페이지는 만들지 않습니다.`, '주소가 바뀌지 않아 새로 고침하면 닫히고, 상세 주소를 공유할 수 없습니다.']
                      : [v.detail ? `상세로 갑니다 (${v.main.detail!.field} 값을 주소에 넣음). 상세에는 "목록으로" 버튼이 생깁니다.` : `상세가 없어 수정 페이지로 바로 갑니다 (${v.main.detail!.field} 값을 주소에 넣음).`]
                }
              />
              {popup && link.on && (
                <label className="flex flex-wrap items-center gap-2 text-sm">
                  <Toggle size="sm" checked={!!v.lazyDetail} onChange={(e) => onChange({ ...v, lazyDetail: e.target.checked })} aria-label="팝업을 처음 열 때 상세 코드 받기" />
                  팝업을 처음 열 때 상세 코드 받기 (지연 로딩)
                  <span className="text-2xs text-gray-500">첫 화면이 가벼워지는 대신 처음 열 때 잠깐 "불러오는 중" 이 보입니다. 상세 화면이 크거나 여는 사람이 적을 때 켜세요.</span>
                </label>
              )}
              {relinked && !link.on && (
                <ToolButton addClass="self-start" onClick={() => onLink(relinked)}>
                  행을 이 상세로 잇기
                </ToolButton>
              )}
            </div>
          </Field>
        )}
        {v.main && v.form && (
          <Field label="등록한 뒤">
            <ChipGroup
              options={[
                { value: 'list', label: '목록으로 이동' },
                { value: 'stay', label: '등록 화면에 그대로' },
              ]}
              value={v.afterSave}
              onChange={(afterSave) => onChange({ ...v, afterSave })}
            />
          </Field>
        )}
        {v.edit && (
          <Field label="수정한 뒤">
            {v.detail && v.main && !popup ? (
              <ChipGroup
                options={[
                  { value: 'detail', label: '상세로 이동' },
                  { value: 'list', label: '목록으로 이동' },
                ]}
                value={goal ?? 'detail'}
                onChange={(afterEdit) => onChange({ ...v, afterEdit })}
              />
            ) : (
              <Notice items={[goal === 'list' ? '목록으로 갑니다 (따로 있는 상세 페이지가 없습니다).' : goal ? '상세로 갑니다.' : '수정 화면에 그대로 있습니다 (갈 화면이 없습니다).']} />
            )}
          </Field>
        )}
        {v.remove && (v.detail || v.edit) && (
          <Field label="삭제한 뒤">
            <Notice items={[popup ? '팝업을 닫고 목록을 다시 불러옵니다. 삭제 버튼은 팝업 아래에 놓입니다.' : `${v.main ? '목록으로 갑니다' : '앞 화면으로 돌아갑니다'}. 삭제 버튼은 ${v.detail ? '상세' : '수정'} 페이지의 제목 줄에 놓이고 확인 창을 거칩니다.`]} />
          </Field>
        )}
        {v.detail && (v.edit || v.remove) && (
          <Field label="버튼 조건">
            <div className="flex flex-col gap-3">
              {v.edit && <ButtonRuleEditor on="edit" value={v.detail} onChange={onDetail} />}
              {v.remove && <ButtonRuleEditor on="remove" value={v.detail} onChange={onDetail} />}
              {((v.edit && v.detail.rules?.edit) || (v.remove && v.detail.rules?.remove)) && <Notice items={['수정 · 삭제 버튼이 제목 줄(팝업은 아래쪽) 대신 상세 내용 위에 놓입니다 — 상태는 상세를 불러온 뒤에 알 수 있어서입니다. 상세 화면의 3단계 코드도 다시 출력하세요.']} />}
            </div>
          </Field>
        )}
        <label className="flex flex-wrap items-center gap-2 text-sm">
          <Toggle size="sm" checked={!!v.withScreens} onChange={(e) => onChange({ ...v, withScreens: e.target.checked })} aria-label="3단계 화면 코드도 함께 출력" />
          3단계 화면 코드도 함께 출력
          <span className="text-2xs text-gray-500">표 · 카드 모양과 경로는 3단계 설정을 따릅니다. 1 · 2단계 코드는 그 단계에서 출력합니다.</span>
        </label>
      </div>
    </Section>
  );
}
