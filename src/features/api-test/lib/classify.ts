/** 오류 → 분류 · 원인 · 처리 방법 */
import { STATUS_CAUSE, timeoutsFor } from '../model/constants';
import type { ErrorInfo } from '../model/types';

export async function classify(e: unknown, level: number, mode: 'mock' | 'real' = 'mock'): Promise<ErrorInfo> {
  const limit = timeoutsFor(mode);
  const err = e as Error & { response?: Response };
  const name = err?.name ?? typeof e;
  const message = err?.message ?? String(e);

  if (name === 'HTTPError' && err.response) {
    const status = err.response.status;
    let serverBody = '';
    try {
      serverBody = await err.response.clone().text();
    } catch {
      /* 이미 읽힘 */
    }
    return {
      name,
      message,
      category: 'http',
      status,
      serverBody,
      title: `HTTP ${status} 오류 — ky 가 HTTPError 를 던졌습니다`,
      causes: [STATUS_CAUSE[status] ?? (status >= 500 ? '서버 오류입니다.' : '요청이 거절되었습니다.'), 'ky 는 2xx 가 아닌 응답을 모두 HTTPError 로 던집니다. 훅에서는 isError = true, error 에 이 오류가 들어갑니다.'],
      handling: `import { HTTPError } from 'ky';

export const { data, error, isError } = useXxx(...);
if (isError) {
  if (error instanceof HTTPError && error.response.status === ${status}) {
    const body = await error.response.json(); // 서버가 보낸 오류 본문
    // 예: 로그인 페이지로 이동 / 안내 메시지
  }
}`,
    };
  }
  const l1 = message.match(/^요청 실패: (\d{3})/);
  if (l1) {
    const status = Number(l1[1]);
    return {
      name,
      message,
      category: 'http',
      status,
      title: `HTTP ${status} 오류 — 생성 코드(L1 fetch)가 Error 를 던졌습니다`,
      causes: [STATUS_CAUSE[status] ?? '요청이 거절되었습니다.', 'L1 은 fetch 를 직접 쓰기 때문에 res.ok 가 아니면 "요청 실패: 상태코드" 메시지로 Error 를 던집니다. 서버 오류 본문은 버려집니다.'],
      handling: `const { error, isError } = useQuery(...);
if (isError) console.log(error.message); // "요청 실패: ${status}"`,
    };
  }
  if (name === 'TimeoutError')
    return {
      name,
      message,
      category: 'timeout',
      title: '시간 초과 — ky 가 TimeoutError 를 던졌습니다',
      causes: [
        `정해진 시간(이 테스트는 ${mode === 'real' ? '실제 서버' : '목 서버'} ${limit.ky / 1000}초, ky 기본 10초) 안에 응답이 오지 않았습니다.`,
        mode === 'real' ? '서버가 느리거나 멈춘 경우입니다. 게이트 창의 요청 로그에서 응답 시간을 확인하고, apiClient 의 timeout 설정을 확인하세요.' : '서버가 느리거나 멈춘 경우입니다. apiClient 의 timeout 설정을 확인하세요.',
      ],
      handling: `import { TimeoutError } from 'ky';

if (error instanceof TimeoutError) {
  // 예: "잠시 후 다시 시도해 주세요" 안내 + refetch 버튼
}`,
    };
  if (name === 'RunnerTimeout')
    return {
      name: '시간 제한 없음',
      message,
      category: 'runner',
      title: `응답이 ${limit.runner / 1000}초 넘게 오지 않아 테스트를 중단했습니다`,
      causes: [level === 1 ? 'L1 은 fetch 를 직접 써서 시간 제한이 없습니다. 실제 화면에서는 로딩 상태가 계속 유지됩니다.' : '요청이 끝나지 않았습니다.', '시간 제한이 필요하면 AbortSignal.timeout(ms) 를 fetch 에 넘기거나 ky(L2 이상)를 쓰세요.'],
      handling: `fetch(url, { signal: AbortSignal.timeout(10_000) });`,
    };
  if (name === 'AbortError')
    return { name, message, category: 'network', title: '요청이 취소되었습니다 (AbortError)', causes: ['컴포넌트가 사라지거나 queryKey 가 바뀌면 React Query 가 이전 요청을 취소합니다.'], handling: '// 보통 따로 처리할 필요 없음' };
  if (name === 'TypeError' && /fetch|network|load failed|게이트/i.test(message))
    return {
      name,
      message,
      category: 'network',
      title: '네트워크 오류 — 서버에 연결하지 못했습니다 (TypeError)',
      causes: ['서버가 꺼져 있거나 주소(포트)가 틀렸습니다.', '브라우저가 CORS 로 막은 경우에도 똑같이 "Failed to fetch" 로만 보입니다. 개발자도구 콘솔에서 CORS 메시지를 확인하세요.', 'HTTPError 와 달리 error.response 가 없습니다.'],
      handling: `if (error instanceof TypeError) {
  // 예: "네트워크 연결을 확인해 주세요"
}`,
    };
  if (name === 'SyntaxError')
    return {
      name,
      message,
      category: 'parse',
      title: '응답을 JSON 으로 읽지 못했습니다 (SyntaxError)',
      causes: ['서버가 JSON 이 아닌 HTML(로그인 페이지 · 프록시 오류 페이지)이나 빈 본문을 보냈습니다.', '상태코드가 200 이라 HTTPError 가 아니라 JSON 파싱 단계에서 실패합니다.'],
      handling: `if (error instanceof SyntaxError) {
  // 응답 형식 오류 — 로그인 만료로 HTML 이 온 경우가 많음
}`,
    };
  if (/Query data cannot be undefined/.test(message))
    return { name, message, category: 'code', title: '조회 결과가 undefined 입니다', causes: ['React Query 는 queryFn 이 undefined 를 돌려주면 오류로 처리합니다. 응답이 비어 있는 API 인지 확인하세요.'], handling: '' };
  return {
    name,
    message,
    category: name === 'TypeError' ? 'code' : 'unknown',
    title: name === 'TypeError' ? `응답을 처리하는 코드에서 오류가 났습니다 (${name})` : `오류 (${name})`,
    causes: name === 'TypeError' ? ['응답 구조가 예상과 달라 생성 코드가 없는 값을 읽으려 했을 수 있습니다. (예: 공통 래퍼가 없는데 result.data 를 읽음)'] : [],
    handling: '',
  };
}
