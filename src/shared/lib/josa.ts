/** 받침에 맞는 조사를 붙인다 — 한글로 끝나지 않으면 둘 다 적는다: 지역을 · 서비스를 · API을(를) */
export function josa(word: string, withFinal: string, without: string): string {
  const w = word.trim();
  const c = w.charCodeAt(w.length - 1);
  if (c >= 0xac00 && c <= 0xd7a3) return word + ((c - 0xac00) % 28 ? withFinal : without);
  return `${word}${withFinal.length === 1 ? `${withFinal}(${without})` : withFinal}`;
}
