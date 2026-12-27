/** 목록의 체크박스 · 일괄 처리 — 고른 행 수 · (바꿀 값) · 처리 버튼 → 확인 창 → 요청 → 목록 다시 불러오기 */
import { type BulkAction, bulkArgs, bulkForm, confirmPopup, defaultFormSettings, type FormCtx, ind, type Kit, makeFormCtx, viewButton } from '@/entities/api';
import type { Level } from '@/shared/lib/generator';
import type { StructureId } from '@/shared/config/structure';
import type { ColumnPlan } from '@/entities/api';
import type { ComponentSettings } from '../model/types';
import { quote } from './cells';

export interface Bulk {
  b: BulkAction;
  fc: FormCtx;
  /** 버튼 글자 */
  label: string;
}

export function makeBulk(b: BulkAction, settings: ComponentSettings, level: Level, structure: StructureId): Bulk {
  const fc = makeFormCtx(bulkForm(b), { ...defaultFormSettings(), apiImportPath: settings.apiImportPath }, level, {}, structure);
  const desc = b.api.description.split(/ — |\n|\(/)[0].trim();
  const remove = b.api.method === 'DELETE' || /^(bulk|batch|multi)?(delete|remove)/i.test(b.api.fnName);
  return { b, fc, label: remove ? '선택 삭제' : b.pick ? '선택 변경' : desc && desc.length <= 12 && !/['"\\{}<>]/.test(desc) ? desc : '선택 처리' };
}

/** 1단계에서 가져올 것 — [이름, 경로] (L1 은 API 함수, 그 밖은 변경 훅) */
export const bulkImport = ({ fc }: Bulk, from: string): [string, string] => (fc.level === 1 ? [fc.spec.fnName, fc.apiFrom(from)] : [fc.spec.hookName, fc.hookFrom(from)]);

export function bulkBar({ b, fc, label }: Bulk, k: Kit, idType: string, columns: ColumnPlan[]): string[] {
  const ui = { kit: k.flavor, used: k.used };
  const L1 = fc.level === 1;
  const num = b.pick?.type.startsWith('number');
  const labels = columns.find((c) => c.key === b.pick?.name)?.options ?? [];
  const values = (b.pick?.options ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  const ids = b.conv ? `target.map(${b.conv})` : 'target';
  const one = b.conv ? `${b.conv}(id)` : 'id';
  const call = (id: string) => `${L1 ? fc.spec.fnName : 'mutateAsync'}(${bulkArgs(fc, b, id, 'value')})`;
  const title = b.api.description.split(/ — |\n|\(/)[0].trim() || label;
  return [
    `type Id = ${idType};`,
    '',
    ...(b.pick
      ? ['/** 한꺼번에 바꿀 값 */', 'const BULK_OPTIONS = [', ...values.map((v) => `  { value: ${num ? Number(v) : quote(v)}, label: ${quote(labels.find((l) => String(l.value) === v)?.label || v)} },`), '] as const;', '']
      : []),
    `/** 고른 행 일괄 처리 — 확인 창을 거쳐 ${b.many ? '한 번에' : '행마다 한 번씩'} 보낸다. 실패한 행은 onDone 으로 돌려줘 고른 채로 남긴다 */`,
    'function BulkBar({ ids, onDone }: { ids: Id[]; onDone: (failed: Id[]) => void }) {',
    '  /** 확인 창에 올린 행 (창이 열린 동안 목록이 바뀌어도 그대로) */',
    '  const [target, setTarget] = useState<Id[] | null>(null);',
    ...(b.pick ? ["  const [value, setValue] = useState<(typeof BULK_OPTIONS)[number]['value']>(BULK_OPTIONS[0].value);"] : []),
    '  const [isPending, setIsPending] = useState(false);',
    "  const [failure, setFailure] = useState('');",
    ...(L1 ? [] : [`  const { mutateAsync } = ${fc.spec.hookName}();`]),
    '  const open = () => {',
    '    if (!ids.length) return;',
    "    setFailure('');",
    '    setTarget(ids);',
    '  };',
    '  const close = () => {',
    '    if (!isPending) setTarget(null);',
    '  };',
    '  const run = async () => {',
    '    if (!target || isPending) return;',
    '    setIsPending(true);',
    `    const results = await Promise.allSettled(${b.many ? `[${call(ids)}]` : `target.map((id) => ${call(one)})`});`,
    ...(b.many ? ["    const failed = results[0].status === 'rejected' ? target : [];"] : ["    const failed = target.filter((_, i) => results[i].status === 'rejected');"]),
    "    const reason = results.find((r) => r.status === 'rejected')?.reason;",
    '    setIsPending(false);',
    '    setTarget(null);',
    '    if (failed.length) setFailure(`${target.length}건 중 ${failed.length}건을 처리하지 못했습니다.${reason instanceof Error ? ` (${reason.message})` : \'\'}`);',
    '    onDone(failed);',
    '  };',
    '',
    '  return (',
    '    <>',
    '      <span className="text-sm text-gray-700">선택 {ids.length}건</span>',
    ...(b.pick ? ind(k.sortSelect('BULK_OPTIONS', 'value', 'setValue', b.pick.label.replace(/["<>{}]/g, '') || '바꿀 값'), 6) : []),
    ...ind(viewButton(ui, label, { onClick: 'open', disabled: '!ids.length' }), 6),
    '      {failure && <p role="alert" className="w-full text-sm text-red-600">{failure}</p>}',
    '      {target && (',
    ...ind(confirmPopup(ui, { title, text: `선택한 {target.length}건 — ${label === '선택 삭제' ? '삭제할까요?' : b.pick ? '{BULK_OPTIONS.find((o) => o.value === value)?.label}(으)로 바꿀까요?' : '진행할까요?'}`, label: label.replace(/^선택 /, ''), run: 'run' }), 8),
    '      )}',
    '    </>',
    '  );',
    '}',
    '',
  ];
}
