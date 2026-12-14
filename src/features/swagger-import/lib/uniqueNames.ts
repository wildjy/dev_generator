/** 여러 API 를 한꺼번에 가져올 때 함수명을 전체에서 유일하게 */
import { type ApiInput, camelCase, pascalCase } from '@/entities/api';

/**
 * 쌓을 때 함수명이 겹치지 않게 한다.
 * 도메인이 달라도 L1/L2 는 api 파일에 함수가 나란히 export 되고 훅 이름도 겹치므로 전체에서 유일해야 한다.
 * 겹치면 도메인 이름을 붙이고 (getGrade → getGradeRegularTest), 그래도 겹치면 번호.
 * @param taken 이미 쌓여 있는 함수명
 */
export function uniqueFnNames(inputs: ApiInput[], taken: string[] = []): void {
  const used = new Set(taken);
  for (const input of inputs) {
    let name = input.fnName;
    if (used.has(name)) name = camelCase(`${input.fnName} ${input.domain}`);
    const base = name;
    for (let i = 2; used.has(name); i++) name = `${base}${i}`;
    if (name !== input.fnName) {
      // 이름에서 나온 타입 이름도 같이 바뀌도록 (스키마 이름이 없는 경우)
      if (input.typeName === `${pascalCase(input.fnName.replace(/^(get|fetch)(?=[A-Z])/, ''))}Response`)
        input.typeName = `${pascalCase(name.replace(/^(get|fetch)(?=[A-Z])/, ''))}Response`;
      input.fnName = name;
    }
    used.add(name);
  }
}
