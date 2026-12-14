// API 코드 패턴 가이드(화면 · src/pages/api-patterns/model/content.ts) → docs/api-patterns.md
//   npm run docs:patterns          → 문서를 다시 만든다
//   (npm run verify 가 문서가 최신인지 확인해 다르면 알려 준다)
// 화면과 문서가 같은 내용을 쓰도록 원본은 content.ts 하나다. 예제 코드는 생성기를 실제로 돌린 결과.
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const PATTERNS_MD = join(root, 'docs', 'api-patterns.md');

/** content.ts 를 Node 에서 읽을 수 있게 묶는다 (화면 코드 · CSS 는 빼고) */
async function loadPatterns() {
  const out = join(root, '.verify-out', 'patterns.mjs');
  mkdirSync(dirname(out), { recursive: true });
  await build({
    stdin: { contents: "export { PATTERNS } from './pages/api-patterns/model/content';", resolveDir: join(root, 'src'), loader: 'ts' },
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: out,
    logLevel: 'error',
    jsx: 'automatic',
    loader: { '.css': 'empty', '.svg': 'empty', '.png': 'empty', '.webp': 'empty' },
    external: ['react', 'react-dom', 'react/jsx-runtime'],
    nodePaths: [join(root, 'node_modules')],
  });
  return (await import(`${pathToFileURL(out).href}?t=${Date.now()}`)).PATTERNS;
}

const cell = (s) => s.replace(/\|/g, '\\|').replace(/\n/g, '<br>');
const lines = (text, pad) => {
  const [head, ...subs] = text.split('\n');
  return [head, ...subs.map((s) => `${pad}- ${s.replace(/^-\s*/, '')}`)].join('\n');
};

function blockMd(b) {
  switch (b.type) {
    case 'h':
      return `### ${b.text}`;
    case 'p':
      return b.text;
    case 'steps':
      return b.items.map((s, i) => `${i + 1}. ${lines(s, '   ')}`).join('\n');
    case 'list':
      return b.items.map((s) => `- ${lines(s, '  ')}`).join('\n');
    case 'tip':
      return b.items.map((s) => `> ${b.tone === 'warn' ? '⚠️ ' : '💡 '}${s}`).join('\n>\n');
    case 'table':
      return [`| ${b.head.map(cell).join(' | ')} |`, `| ${b.head.map(() => '---').join(' | ')} |`, ...b.rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n');
    case 'code': {
      const lang = /[├└]─/.test(b.code) ? 'text' : 'tsx';
      return `${b.title ? `**${b.title}**\n\n` : ''}\`\`\`${lang}\n${b.code}\n\`\`\``;
    }
    case 'figure':
      return `![${b.caption}](../public/guide/${b.src})`;
    default:
      throw new Error(`알 수 없는 블록: ${b.type}`);
  }
}

export async function buildPatternsMd() {
  const chapters = await loadPatterns();
  const toc = chapters.map((c, i) => `${i + 1}. [${c.title}](#${i + 1}-${c.title.replace(/[^\p{L}\p{N}\s-]/gu, '').trim().replace(/\s+/g, '-').toLowerCase()}) — ${c.summary}`);
  return [
    '# API 코드 패턴 가이드',
    '',
    '> 이 문서는 `npm run docs:patterns` 가 화면의 **메뉴 › 안내 › API 코드 패턴 가이드**(`src/pages/api-patterns/model/content.ts`)에서 만듭니다. 직접 고치지 말고 content.ts 를 고친 뒤 다시 만드세요.',
    '> 생성 코드 예제는 생성기를 실제로 돌린 결과입니다 (대상: `@tanstack/react-query` 5.90 · `ky` 1.14).',
    '',
    '## 목차',
    '',
    ...toc,
    '',
    ...chapters.flatMap((c, i) => [`## ${i + 1}. ${c.title}`, '', `_${c.summary}_`, '', ...c.blocks.flatMap((b) => [blockMd(b), '']) ]),
  ].join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const md = await buildPatternsMd();
  let before = '';
  try {
    before = readFileSync(PATTERNS_MD, 'utf8');
  } catch {
    /* 처음 만듦 */
  }
  writeFileSync(PATTERNS_MD, md);
  console.log(`${before === md ? '변경 없음' : '갱신'}: docs/api-patterns.md (${md.split('\n').length}줄)`);
}
