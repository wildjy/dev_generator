import ky, { HTTPError } from 'ky';
import { mockFetch } from './mockServer';

/** 서버가 적어 준 이유를 error.message 로 — 화면은 error.message 만 보이면 된다 */
const client = ky.create({
  prefixUrl: 'https://api.example.com/api/v1',
  fetch: mockFetch, // 실습용 가짜 서버 — 프로젝트에서는 이 줄을 뺀다
  hooks: {
    beforeError: [
      async (error) => {
        if (error instanceof HTTPError) {
          const body = (await error.response.clone().json().catch(() => null)) as { message?: string } | null;
          if (body?.message) error.message = body.message;
        }
        return error;
      },
    ],
  },
});

export default function apiClient() {
  return client;
}
