/**
 * 가이드 예제 코드 — 손으로 옮겨 적지 않고 "예시 불러오기"의 입력으로 생성기를 실제로 돌린 결과를 쓴다.
 * 생성 규칙이 바뀌면 가이드의 예제도 같이 바뀐다 (npm run docs:patterns 로 docs/api-patterns.md 도 다시 만든다).
 */
import { type ApiInput, type ApiSettings, defaultApiSettings } from '@/entities/api';
import { API_SAMPLES, generateApiStack } from '@/features/api-codegen';
import type { Level } from '@/shared/lib/generator';

/** 패턴 설명은 코드 모양을 보이는 것이라 한 파일에 모아 보이는 평면 구조로 (폴더 배치는 API 연동 출력의 폴더 구조) */
const SETTINGS: ApiSettings = { ...defaultApiSettings(), stripPrefix: '/api/v1', structure: 'flat' };

/** 예시 이름 일부로 입력 하나 (patch 로 일부만 바꿀 수 있다) */
export const sample = (name: string, patch: Partial<ApiInput> = {}): ApiInput => {
  const s = API_SAMPLES.find((x) => x.name.includes(name));
  if (!s) throw new Error(`가이드 예제: "${name}" 예시가 없습니다.`);
  return { ...s.input(), ...patch };
};

/**
 * 생성 결과에서 파일 하나. file = 경로에 들어 있는 글자 (예: 'queries.ts', 'mutations', 'api/index', 'types').
 * pick 을 주면 그 이름이 들어 있는 블록(빈 줄로 나뉜 덩어리)만 골라 짧게 보여 준다.
 */
export function gen(inputs: ApiInput[], level: Level, file: string, opts: { pick?: string[]; settings?: Partial<ApiSettings> } = {}): string {
  const res = generateApiStack(inputs, { ...SETTINGS, ...opts.settings }, level);
  const f = res.files.find((x) => x.path.includes(file));
  if (!f) throw new Error(`가이드 예제: 생성 결과에 "${file}" 파일이 없습니다 (${res.files.map((x) => x.path).join(', ')})`);
  const code = f.code.trimEnd();
  if (!opts.pick) return code;
  const blocks = code.split(/\n\n(?=\S)/);
  const has = (b: string, p: string) => new RegExp(`(^|[^\\w$])${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\w$]|$)`).test(b);
  const missing = opts.pick.filter((p) => !blocks.some((b) => has(b, p)));
  if (missing.length) throw new Error(`가이드 예제: ${file} (L${level}) 에 "${missing.join('", "')}" 블록이 없습니다.`);
  return blocks.filter((b) => opts.pick!.some((p) => has(b, p))).join('\n\n');
}
