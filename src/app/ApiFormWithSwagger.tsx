import { ApiForm, type ApiFormProps } from '@/features/api-codegen';
import { SwaggerApiPicker, useResponseShapes } from '@/widgets/swagger-api-picker';

/**
 * "API 연동" 입력 폼 + Swagger 연결에서 넘어온 경우의 도움
 * - ① API 주소 위의 Swagger API 드롭다운
 * - ⑥ 응답 "예시 모양 넣기" 에 연결한 문서의 스키마 (응답 정의가 빠진 API 도 문서의 모양으로)
 */
export function ApiFormWithSwagger(props: ApiFormProps) {
  const shapes = useResponseShapes(props.value);
  return <ApiForm {...props} urlTop={<SwaggerApiPicker value={props.value} onChange={props.onChange} />} responseShapes={shapes} />;
}
