/** 문자열에 ${} 가 있으면 템플릿 리터럴, 없으면 작은따옴표 문자열 */
export const strLit = (s: string) => (s.includes('${') ? `\`${s}\`` : `'${s.replace(/'/g, "\\'")}'`);

const PARAM_RE = /\{([A-Za-z_$][\w$]*)\}|:([A-Za-z_$][\w$]*)/g;

/** 경로의 {x}/:x 를 ${...} 로 치환 */
export const fillPath = (path: string, render: (name: string) => string) =>
  path.replace(PARAM_RE, (_, a, b) => `\${${render(a ?? b)}}`);

/** 코드 본문에서 실제로 쓰인 이름만 골라 import 문 생성 */
export function importLine(code: string, names: string[], from: string, typeOnly: boolean): string {
  const used = names.filter((n) => new RegExp(`(?<![\\w$.])${n.replace(/\$/g, '\\$')}(?![\\w$])`).test(code));
  if (!used.length) return '';
  return `import ${typeOnly ? 'type ' : ''}{ ${[...new Set(used)].sort().join(', ')} } from '${from}';`;
}

/** 여러 줄 문자열 들여쓰기 */
export const indent = (code: string, pad: string) =>
  code
    .split('\n')
    .map((l) => (l.trim() ? pad + l : l))
    .join('\n');

/** JSDoc 블록 */
export const jsdoc = (lines: (string | false | undefined | null)[], pad = '') => {
  const ls = lines.filter((l): l is string => typeof l === 'string');
  if (!ls.length) return '';
  if (ls.length === 1) return `${pad}/** ${ls[0]} */\n`;
  return `${pad}/**\n${ls.map((l) => `${pad} * ${l}`).join('\n')}\n${pad} */\n`;
};

export const joinBlocks = (...blocks: (string | false | undefined | null)[]) =>
  blocks.filter((b): b is string => !!b && !!b.trim()).join('\n\n') + '\n';
