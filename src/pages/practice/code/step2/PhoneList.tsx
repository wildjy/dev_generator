import { useMemberPhones } from '../queries/member.queries';
import { button } from '../styles';

/** 번호 목록 — 불러오는 중 · 실패 · 없음 · 있음, 네 가지를 모두 그린다 */
export function PhoneList() {
  const { data, isPending, isError, error, refetch } = useMemberPhones();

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
        <li key={phone.phoneId} className="rounded-lg border border-gray-200 px-3 py-2 text-sm">
          <b>{phone.maskedNumber}</b>
          <span className="ml-2 text-gray-500">{new Date(phone.registeredAt).toLocaleDateString('ko-KR')} 등록</span>
        </li>
      ))}
    </ul>
  );
}
