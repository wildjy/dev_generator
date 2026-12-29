/** 'order-items', 'order_items', 'order items' → ['order', 'items'] */
export const words = (s: string): string[] =>
  s
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean);

export const camelCase = (s: string): string => {
  const w = words(s);
  if (!w.length) return '';
  const out = w
    .map((x, i) => (i === 0 ? x.charAt(0).toLowerCase() + x.slice(1) : x.charAt(0).toUpperCase() + x.slice(1)))
    .join('');
  return /^[0-9]/.test(out) ? `_${out}` : out;
};

export const pascalCase = (s: string): string => {
  const c = camelCase(s);
  return c.charAt(0).toUpperCase() + c.slice(1);
};

const IDENT = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
export const isIdent = (s: string) => IDENT.test(s);

/** 객체 프로퍼티 키 출력 (식별자가 아니면 따옴표) */
export const propKey = (key: string) => (isIdent(key) ? key : `'${key.replace(/'/g, "\\'")}'`);

/** 프로퍼티 접근식 */
export const access = (obj: string, key: string) => (isIdent(key) ? `${obj}.${key}` : `${obj}[${propKey(key)}]`);

/** 간단 단수화: products → Product, categories → Category, list → List */
export const singular = (s: string): string => {
  if (/ies$/i.test(s) && s.length > 4) return s.replace(/ies$/i, 'y');
  if (/(ss|us|is)$/i.test(s)) return s;
  if (/(ches|shes|xes)$/i.test(s)) return s.replace(/es$/i, '');
  if (/s$/i.test(s) && s.length > 3) return s.replace(/s$/i, '');
  return s;
};

const VERBS = ['get', 'fetch', 'check', 'save', 'update', 'delete', 'remove', 'create', 'search', 'find', 'post', 'put', 'patch', 'upload', 'download', 'is', 'has', 'set', 'add', 'apply', 'cancel', 'submit'];

export const startsWithVerb = (name: string) => {
  const first = words(name)[0]?.toLowerCase() ?? '';
  return VERBS.includes(first);
};

/** fetchProducts → useProducts, checkStock → useCheckStock */
export const toHookName = (fnName: string, isMutation: boolean): string => {
  if (isMutation) return `use${pascalCase(fnName)}Mutation`;
  const stripped = fnName.replace(/^(get|fetch)(?=[A-Z])/, '');
  return `use${pascalCase(stripped || fnName)}`;
};

export const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
