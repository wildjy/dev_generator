import { useQuery } from '@tanstack/react-query';
import { fetchMemberPhones } from '../api';

/** 내 휴대폰 번호 목록 */
export const useMemberPhones = () => {
  return useQuery({
    queryKey: ['member', 'memberPhones'],
    queryFn: () => fetchMemberPhones(),
  });
};
