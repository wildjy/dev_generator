/** 결과 표시용 글자 · 색 변환 */

export const pretty = (text: string | undefined | null) => {
  if (text === undefined || text === null) return '';
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
};

export const show = (v: unknown) => (v === undefined ? 'undefined' : JSON.stringify(v, null, 2));

export const statusTone = (status?: number) => (status === undefined ? 'gray' : status < 300 ? 'teal' : status < 500 ? 'amber' : 'red');
