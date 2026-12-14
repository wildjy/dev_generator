import { ApiForm, type ApiFormProps } from '@/features/api-codegen';
import { SwaggerApiPicker } from '@/widgets/swagger-api-picker';

/** "API 연동" 입력 폼 + ① API 주소 위의 Swagger API 드롭다운 (Swagger 연결에서 넘어온 경우에만 보임) */
export function ApiFormWithSwagger(props: ApiFormProps) {
  return <ApiForm {...props} urlTop={<SwaggerApiPicker value={props.value} onChange={props.onChange} />} />;
}
