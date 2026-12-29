import { KEY_FACTORY_PACKAGE, type Spec } from '@/entities/api';
import { importLine, joinBlocks } from './codeUtil';
import { query1, query2, query3, query4, query5 } from './query/queries';
import { generateMutations } from './query/mutations';

/**
 * 같은 도메인 · 같은 종류(조회/변경)의 API 들을 한 파일로 조립.
 * 조회는 queryKeys / queryOptions 객체에 항목이 쌓이고, 변경은 훅이 차례로 쌓인다.
 * allQueries: 전체 스택의 조회 API (변경 훅의 무효화 키를 맞추는 데 사용)
 * imp: import 경로 — 없으면 ⚙ 설정값 (평면 구조)
 */
export interface QueryImports {
  api: string;
  types: string;
  /** 캐시 직접 갱신 대상 도메인의 key factory 가 있는 파일 */
  keys: (domain: string) => string;
  /** 공통 응답 래퍼 파일과 그 타입 이름들 (나눠 넣는 구조) */
  response?: string;
  responseNames?: string[];
}

export function assembleQuery(specs: Spec[], typeNames: string[], allQueries: Spec[], imp?: QueryImports): { code: string; tsx: boolean } {
  const s = specs[0];
  const L = s.level;
  const from: QueryImports = imp ?? { api: s.settings.apiImportPath, types: s.typesImport, keys: (d) => `./${d}.queries` };
  let body: string;
  const rq = new Set<string>();
  const rqTypes = new Set<string>();

  const extraImports: string[] = [];
  if (!s.isMutation) {
    body =
      L === 1 ? specs.map(query1).join('\n\n') : L === 2 ? specs.map(query2).join('\n\n') : L === 3 ? query3(specs) : L === 4 ? query4(specs) : query5(specs);
    rq.add('useQuery');
    if (L >= 4) {
      rq.add('queryOptions');
      rqTypes.add('UseQueryOptions');
    }
    if (L >= 5) {
      rq.add('useSuspenseQuery');
      rqTypes.add('QueryClient');
    }
    if (body.includes('keepPreviousData')) rq.add('keepPreviousData');
    if (body.includes('useInfiniteQuery(')) rq.add('useInfiniteQuery');
    if (body.includes('infiniteQueryOptions(')) rq.add('infiniteQueryOptions');
    if (body.includes('= createQueryKeys(')) extraImports.push(`import { createQueryKeys } from '${KEY_FACTORY_PACKAGE}';`);
  } else {
    const m = generateMutations(specs, L, allQueries);
    body = m.code;
    rq.add('useMutation');
    if (body.includes('useQueryClient()')) rq.add('useQueryClient');
    if (L >= 4) {
      rq.add('mutationOptions');
      rqTypes.add('UseMutationOptions');
    }
    // 캐시 직접 갱신 대상의 key factory (queries/{domain}.queries.ts)
    for (const [domain, keysObj] of m.keyImports) extraImports.push(`import { ${keysObj} } from '${from.keys(domain)}';`);
  }
  // 오류 타입: DefaultError 는 react-query 에서, 그 밖의 타입은 설정의 import 문
  const errUsed = L >= 3 && s.errorType !== 'Error' && new RegExp(`\\b${s.errorType.replace(/[^\w$]/g, '')}\\b`).test(body);
  if (errUsed && s.errorType === 'DefaultError') rqTypes.add('DefaultError');
  else if (errUsed && s.errorImport) extraImports.push(s.errorImport);

  const rqImport = `import { ${[...[...rq].sort(), ...[...rqTypes].sort().map((t) => `type ${t}`)].join(', ')} } from '@tanstack/react-query';`;
  const apiImport =
    L <= 2
      ? `import { ${specs.map((x) => x.fnName).join(', ')} } from '${from.api}';`
      : `import { ${s.apiObj} } from '${from.api}';`;
  const imports = [rqImport, ...extraImports, apiImport, from.response ? importLine(body, from.responseNames ?? [], from.response, true) : '', importLine(body, typeNames, from.types, true)].filter(Boolean);
  return { code: joinBlocks(imports.join('\n'), body), tsx: L === 1 };
}
