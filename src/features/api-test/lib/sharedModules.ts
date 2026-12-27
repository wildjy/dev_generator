/**
 * 생성 화면 코드가 가져오는 sharedUI 부품의 실제 모듈 — 브라우저 실행기(모듈 로더)에 넘긴다.
 * API 테스트 실사용 화면 · 상태 · 폼 / UI 컴포넌트 미리 보기가 같이 쓴다 (부품 목록은 entities/api SHARED_UI_PARTS).
 */
import { SHARED_UI_PARTS } from '@/entities/api';
import * as SharedBadge from '@/shared/ui/sharedUI/Badge';
import * as SharedButton from '@/shared/ui/sharedUI/Button';
import * as SharedCheckBox from '@/shared/ui/sharedUI/Input/CheckBox';
import * as SharedField from '@/shared/ui/sharedUI/Input/Field';
import * as SharedRadio from '@/shared/ui/sharedUI/Input/Radio';
import * as SharedSelect from '@/shared/ui/sharedUI/Input/Select';
import * as SharedTextArea from '@/shared/ui/sharedUI/Input/TextArea';
import * as SharedTextInput from '@/shared/ui/sharedUI/Input/TextInput';
import * as SharedLayerPopup from '@/shared/ui/sharedUI/LayerPopup/LayerPopup';
import * as SharedLoading from '@/shared/ui/sharedUI/Loading';
import * as SharedNoData from '@/shared/ui/sharedUI/NoData';
import * as SharedPagination from '@/shared/ui/sharedUI/Pagination/Pagination';
import * as SharedTab from '@/shared/ui/sharedUI/Tab/Tab';

const MODULES: Record<string, unknown> = {
  Badge: SharedBadge,
  Button: SharedButton,
  'Input/CheckBox': SharedCheckBox,
  'Input/Field': SharedField,
  'Input/Radio': SharedRadio,
  'Input/Select': SharedSelect,
  'Input/TextArea': SharedTextArea,
  'Input/TextInput': SharedTextInput,
  'LayerPopup/LayerPopup': SharedLayerPopup,
  Loading: SharedLoading,
  NoData: SharedNoData,
  'Pagination/Pagination': SharedPagination,
  'Tab/Tab': SharedTab,
};

/** 모듈 로더에 넘길 외부 모듈 — '{sharedUI 경로}/{부품 위치}' → 실제 모듈 */
export function sharedUiExternals(sharedUiPath?: string): Record<string, unknown> {
  const root = (sharedUiPath?.trim() || '@/shared/ui/sharedUI').replace(/\/+$/, '');
  return Object.fromEntries(Object.values(SHARED_UI_PARTS).map((p) => [`${root}/${p.from}`, { __esModule: true, ...(MODULES[p.from] as object) }]));
}
