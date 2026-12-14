import { useMemo, type ReactNode } from 'react';

/** 외부 라이브러리 없이 동작하는 간단한 TS/TSX 하이라이터 */
const TOKEN =
  /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|(`(?:\\[\s\S]|[^`\\])*`|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*")|\b(import|from|export|default|const|let|var|function|return|async|await|if|else|type|interface|extends|as|typeof|keyof|new|throw|true|false|null|undefined|void)\b|\b(\d+(?:\.\d+)?)\b|\b([A-Z][A-Za-z0-9_]*)\b/g;

const CLS = ['', 'c-com', 'c-str', 'c-kw', 'c-num', 'c-type'];

function highlight(code: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of code.matchAll(TOKEN)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push(code.slice(last, idx));
    const group = m.findIndex((g, gi) => gi > 0 && g !== undefined);
    out.push(
      <span key={i++} className={CLS[group]}>
        {m[0]}
      </span>,
    );
    last = idx + m[0].length;
  }
  if (last < code.length) out.push(code.slice(last));
  return out;
}

export function CodeBlock({ code }: { code: string }) {
  const nodes = useMemo(() => highlight(code), [code]);
  const lineCount = code.split('\n').length;
  return (
    <div className="code scrollbar-thin">
      <pre className="code-gutter" aria-hidden>
        {Array.from({ length: lineCount }, (_, i) => i + 1).join('\n')}
      </pre>
      <pre className="code-body scrollbar-thin">
        <code>{nodes}</code>
      </pre>
    </div>
  );
}
