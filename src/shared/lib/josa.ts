/** 받침에 맞는 조사 — 한글로 끝나지 않으면 둘 다 적는다: 지역을 · 서비스를 · API 을(를) */
export function josa(word: string, withFinal: string, without: string): string {
  const w = word.trim();
  const code = w.charCodeAt(w.length - 1) - 0xac00;
  if (!(code >= 0 && code <= 11171)) return `${w} ${withFinal}(${without})`;
  return w + (code % 28 ? withFinal : without);
}
