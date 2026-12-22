/** 폼 입력 모델 (types · defaults · API → 폼 변환) — 바탕은 entities/api 의 폼 묶음 (3단계 UI 컴포넌트도 같이 씀) */
export {
  type FormKind,
  type Control,
  type FieldType,
  type FieldIn,
  type FormField,
  type FixedValue,
  type FormInput,
  type FormSettings,
  newFieldId,
  emptyField,
  defaultFormInput,
  defaultFormSettings,
  controlFor,
  formBaseName,
  listBaseName,
  formFromApi,
} from '@/entities/api';
