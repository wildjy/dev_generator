/** 클립보드 복사 — file:// 처럼 navigator.clipboard 가 막힌 환경을 위한 폴백 포함 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* 폴백으로 진행 */
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(ta);
  return ok;
}

export const downloadText = (filename: string, text: string, mime = 'text/plain') => downloadBlob(filename, new Blob([text], { type: `${mime};charset=utf-8` }));

export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function pickTextFile(accept = '.json'): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      file.text().then(resolve, () => resolve(null));
    };
    input.click();
  });
}

/* ───────────────────────── localStorage ───────────────────────── */

const NS = 'dev-generator';

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`${NS}:${key}`);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

export function loadRaw<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`${NS}:${key}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const SAVED_EVENT = `${NS}:saved`;

export function save(key: string, value: unknown) {
  try {
    localStorage.setItem(`${NS}:${key}`, JSON.stringify(value));
  } catch {
    /* 저장 공간 부족 등은 무시 */
  }
  window.dispatchEvent(new CustomEvent(SAVED_EVENT, { detail: key }));
}

/** 이 키가 save 될 때마다 fn — 저장소를 읽어 그리는 화면이 저장 뒤에 다시 그리게 (돌려준 함수로 해제) */
export function onSaved(key: string, fn: () => void): () => void {
  const h = (e: Event) => {
    if ((e as CustomEvent<string>).detail === key) fn();
  };
  window.addEventListener(SAVED_EVENT, h);
  return () => window.removeEventListener(SAVED_EVENT, h);
}

export function remove(key: string) {
  try {
    localStorage.removeItem(`${NS}:${key}`);
  } catch {
    /* 무시 */
  }
}
