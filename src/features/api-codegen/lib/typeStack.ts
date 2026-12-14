/** 여러 API 의 타입 파일을 한 도메인 파일로 쌓을 때 쓰는 헬퍼 */

export interface TypeChunk {
  name: string;
  code: string;
}
export interface TypeSection {
  header: string;
  chunks: TypeChunk[];
}

export const EMPTY_TYPES = 'export {};';

/** 타입 파일 텍스트 → 섹션(// ── 제목) · 선언 단위로 분해 */
export function parseTypes(code: string): TypeSection[] {
  const sections: TypeSection[] = [];
  for (const raw of code.trimEnd().split('\n\n')) {
    let text = raw;
    if (text.startsWith('// ── ')) {
      const nl = text.indexOf('\n');
      sections.push({ header: text.slice(0, nl), chunks: [] });
      text = text.slice(nl + 1);
    }
    if (!sections.length) sections.push({ header: '', chunks: [] });
    const m = /^(?:export )?(?:interface|type|const|function) ([A-Za-z_$][\w$]*)/m.exec(text);
    sections[sections.length - 1].chunks.push({ name: m ? m[1] : '', code: text });
  }
  return sections;
}

export const printTypes = (sections: TypeSection[]) =>
  sections
    .filter((s) => s.chunks.length)
    .map((s) => [s.header, s.chunks.map((c) => c.code).join('\n\n')].filter(Boolean).join('\n'))
    .join('\n\n');

export const isEmptyTypes = (code: string) => code.trimEnd().endsWith(EMPTY_TYPES) && !/export (interface|type) /.test(code);
