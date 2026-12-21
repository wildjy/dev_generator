/** 경로 목록 → 폴더 트리 — 출력 패널 "생성 파일" 트리 · 폴더 구조 고르기 창이 같이 쓴다 */

export interface PathFolder<T> {
  name: string;
  folders: PathFolder<T>[];
  files: T[];
}

/** 경로들 → 폴더 트리 (폴더 · 파일 모두 처음 나온 순서 유지) */
export function buildPathTree<T>(items: T[], pathOf: (t: T) => string): PathFolder<T> {
  const root: PathFolder<T> = { name: '', folders: [], files: [] };
  for (const it of items) {
    let cur = root;
    for (const dir of pathOf(it).split('/').slice(0, -1)) {
      let next = cur.folders.find((x) => x.name === dir);
      if (!next) {
        next = { name: dir, folders: [], files: [] };
        cur.folders.push(next);
      }
      cur = next;
    }
    cur.files.push(it);
  }
  return root;
}

/** 자식이 폴더 하나뿐인 폴더는 한 줄로 합친다 (src/entities/product/) */
export function compactPathTree<T>(f: PathFolder<T>): PathFolder<T> {
  let cur = f;
  while (cur.files.length === 0 && cur.folders.length === 1) {
    const only = cur.folders[0];
    cur = { name: cur.name ? `${cur.name}/${only.name}` : only.name, folders: only.folders, files: only.files };
  }
  return { ...cur, folders: cur.folders.map(compactPathTree) };
}

/** 경로의 파일 이름 */
export const baseName = (path: string) => path.split('/').pop() ?? path;
