import { apiQueryGenerator } from '@/features/api-codegen';
import type { AnyGenerator } from '@/shared/lib/generator';

/**
 * 생성기 등록소.
 * 새 생성기를 만들면 src/features/<이름>/index.ts 에서 Generator 를 export 하고 여기에 추가한다.
 */
export const GENERATORS: AnyGenerator[] = [apiQueryGenerator];
