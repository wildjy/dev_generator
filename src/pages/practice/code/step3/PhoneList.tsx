import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useDeleteMemberPhoneMutation } from '../queries/member.mutations';
import { useMemberPhones } from '../queries/member.queries';
import { button, primary } from '../styles';

/** 번호 목록 + 해제 — 바로 지우지 않고 그 줄에서 한 번 더 묻는다 */
export function PhoneList() {
  const { data, isPending, isError, error, refetch } = useMemberPhones();
  const queryClient = useQueryClient();
  const remove = useDeleteMemberPhoneMutation();
  /** 지금 "해제할까요?" 를 묻고 있는 번호 */
  const [askId, setAskId] = useState<number | null>(null);

  const ask = (id: number | null) => {
    remove.reset(); // 앞에서 난 오류를 지운다
    setAskId(id);
  };
  const removePhone = (id: number) =>
    remove.mutate(id, {
      onSuccess: () => {
        setAskId(null);
        // 서버의 목록이 바뀌었으니 다시 받는다 — 조회할 때 쓴 queryKey 와 같아야 한다
        queryClient.invalidateQueries({ queryKey: ['member', 'memberPhones'] });
      },
    });

  if (isPending) return <p className="text-sm">번호를 불러오는 중입니다…</p>;
  if (isError)
    return (
      <div role="alert" className="flex items-center justify-between gap-3 text-sm text-red-600">
        {error.message}
        <button type="button" className={button} onClick={() => refetch()}>
          다시 시도
        </button>
      </div>
    );
  if (data.phones.length === 0) return <p className="text-sm">등록한 번호가 없습니다.</p>;

  return (
    <ul className="flex flex-col gap-2">
      {data.phones.map((phone) => (
        <li key={phone.phoneId} className="flex flex-wrap items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm">
          <b className="flex-1">{phone.maskedNumber}</b>
          {askId === phone.phoneId ? (
            <>
              <button type="button" className={primary} disabled={remove.isPending} onClick={() => removePhone(phone.phoneId)}>
                {remove.isPending ? '해제하는 중…' : '정말 해제'}
              </button>
              <button type="button" className={button} disabled={remove.isPending} onClick={() => ask(null)}>
                취소
              </button>
              {remove.isError && (
                <p role="alert" className="basis-full text-red-600">
                  {remove.error.message}
                </p>
              )}
            </>
          ) : (
            <button type="button" className={button} disabled={remove.isPending} onClick={() => ask(phone.phoneId)}>
              해제
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
