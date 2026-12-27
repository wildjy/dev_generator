/** 요청 본문 읽기 — FormData(파일 업로드)는 { 이름: 값 } JSON 으로 (파일은 이름 · 크기 · 형식만). 기록 · 요청 검사 · 목 응답이 같은 모양을 본다 */
export async function readBody(req: Request): Promise<string | null> {
  if (['GET', 'HEAD'].includes(req.method)) return null;
  const copy = req.clone();
  if (!/^multipart\/form-data/i.test(req.headers.get('content-type') ?? '')) return copy.text();
  const out: Record<string, unknown> = {};
  for (const [key, v] of (await copy.formData()).entries()) {
    const value = typeof v === 'string' ? v : { name: v.name, size: v.size, type: v.type };
    // 같은 이름이 여러 번이면 목록
    if (!(key in out)) out[key] = value;
    else out[key] = Array.isArray(out[key]) ? [...(out[key] as unknown[]), value] : [out[key], value];
  }
  return JSON.stringify(out);
}
