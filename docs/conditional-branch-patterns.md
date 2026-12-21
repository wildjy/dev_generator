# 조건 분기 · 예외 처리 패턴 전수조사

> 코드값·상태·null 여부에 따라 **화면 문구 · 값 · 색 · 노출 여부**를 바꾸는 코드를 모노레포 전체(`apps/ libs/ packages/`)에서 조사해 기법별로 정리한다.
> 출발점: 기준 코드에 따라 안내 문구 목록을 돌려주는 상수 함수(`BASIS_INFO_TEXTS`).
> 용도: 추후 **자동화 프레임(탐지 → 판정 → 리팩토링 제안)** 의 재료.
> 표기: 실제 식별자 · 경로 · 도메인 용어는 일반 명칭으로 바꿨다. 경로는 `<app>` · `<domain>` 자리표시자로 쓴다.
> 조사일: 2026-12-21

---

## 0. 조사 방법과 규모

ripgrep 으로 검색했고 `node_modules` · 빌드 산출물 · 스토리 파일은 제외했다.

| 신호 | 정규식 | 결과 |
| --- | --- | --- |
| 숫자 코드 삼항 | `=== [0-9] \?` | 192건 / 102파일 |
| Record 룩업 맵 | `Record<` | 379건 / 214파일 |
| switch 분기 | `switch \(` | 66건 / 55파일 |
| 공통코드 라벨 조회 | `labelByCode\(` | 143건 / 96파일 |
| null 폴백 `??` | `\?\? '-'` | 343건 / 123파일 |
| null·0 폴백 `\|\|` | `\|\| '-'` | 320건 / 71파일 ⚠️ |
| 공통 포맷터 | `formatDisplay\(` | 133건 / 38파일 |
| 난독화 숫자 렌더러 | `renderObfuscatedNumber\(` | 70건 / 19파일 |
| 상태 문구 | `'계산불가'` | 47건 / 18파일 |
| 뷰모델 파일 | `*.view.ts(x)` | 41파일 (spec 25) |

---

## 1. 분류 축

분기 코드는 두 축으로 나눈다.

- **무엇을 바꾸나**: 문구(copy) · 값 표기(format) · 스타일(class) · 노출 여부(render) · 동작(action)
- **어떻게 바꾸나**: 아래 P1~P10 기법

---

## 2. 기법 카탈로그

### P1. 코드 → 결과 함수 (공통 base + 확장)

```ts
// <app>/entities/<domain>/libs/const.ts
export function BASIS_INFO_TEXTS(value: BasisType) {   // BasisType = 1 | 2
  return value === 2 ? [...BASE_INFO, EXTRA_INFO] : BASE_INFO;
}
```

- **언제**: 코드값마다 문구 목록이 다르지만 **한쪽이 다른 쪽의 상위집합**일 때.
- **기법**: 공통 조각을 상수로 빼고, 확장 쪽은 spread 로 덧붙인다.
- **안티패턴(정리 전)**: 분기마다 같은 문구를 복붙했다 → 한쪽만 고치면 문구가 어긋난다. 도달할 수 없는 `return []` 도 있었다.
- **탐지 신호**: `if (value === N) return [...]` 블록끼리 같은 문자열 리터럴이 중복된다.

### P2. Record 룩업 맵 + `??` 폴백

```ts
// <app>/window/<domain>/ui/result/resultMessage.ts
const STATUS_MESSAGE: Record<ResultStatus, ResultMessage> = { Approved: {...}, Declined: {...}, Pending: {...} };
return STATUS_MESSAGE[data.status] ?? STATUS_MESSAGE.Pending;
```

- **언제**: 코드 → 결과가 1:1 이고 분기가 3개 이상일 때.
- **기법**:
  - `Record<유니온, T>` 로 **키 누락을 컴파일 타임에** 잡는다.
  - 모르는 키(서버 선배포)는 `??` 로 **안전한 쪽** 폴백을 준다.
- **폴백 방향 원칙**: 틀렸을 때 피해가 작은 쪽으로 떨어뜨린다. 예: 결제 상태를 모르면 "실패"가 아니라 "확인 중" — 실패로 보이면 재결제를 유발한다.

### P3. switch + default (정규화 · 미지 코드 처리)

```ts
// <app>/entities/<domain>/libs/statusTone.ts
switch (code) { case NEW: return 'blue'; case KEEP: return 'teal'; case OUT: return 'amber'; default: return null; }

// <app>/entities/<domain>/libs/resultStatus.ts
case FAIL: default: return RESULT_STATUS.FAILED;   // 미지 코드 → FAIL 로 정규화
```

- **언제**: 결과가 단순 값(색·톤)이거나, 들어온 코드를 **내부 표준값으로 정규화**할 때.
- **default 결정 규칙**(주석으로 근거를 남긴다):
  - 눈에 띄어야 하는 이상값 → `null` 반환 후 호출부에서 숨김 (상태 톤)
  - 보수적으로 처리해야 하는 값 → 가장 불리한 상태로 (결과 상태 → FAIL)

### P4. 공통코드 테이블 조회

```ts
// libs/shared/config/code-table.ts
labelByCode('STATUS_CODES', code) ?? null
```

- **언제**: 코드 → **라벨**. 서버 공통코드 정의(`CodeTable`)에 이미 있는 이름.
- **원칙**: 라벨을 하드코딩한 삼항(`code === '1' ? '기준 A' : ...`)보다 우선한다. 상수도 `CodeTable...CODE` 에서 파생한다(매직 넘버 금지).
- **규모**: 96파일에서 사용 — 가장 널리 퍼진 정석 패턴이다.

### P5. 상태 가드 체인 (우선순위 early return)

```ts
// resultMessage.ts — resolveResultMessage
if (orderId === '') return 주문없음;
if (isError)        return 확인실패(=pending 아이콘, 재확인 버튼);
if (isLoading || !data) return 확인중;
return STATUS_MESSAGE[data.status] ?? STATUS_MESSAGE.Pending;
```

- **언제**: 입력 상태(파라미터 · 로딩 · 에러 · 데이터)가 여러 겹일 때.
- **기법**: 위에서부터 **더 근본적인 실패**를 먼저 반환하고, 마지막에 P2 맵으로 넘긴다.
- **반환 형태**: 문구 + 아이콘 + 버튼(action)을 하나의 객체(`ResultMessage`)로 묶어 컴포넌트는 그리기만 한다.

### P6. 뷰모델 변환 (`*.view.ts` + spec)

```ts
// <app>/modules/<domain>/detail.view.ts
function formatScoreText(v: number | null) { return v === null ? '-' : `${formatDisplay(v)}점`; }
function formatTitleRank(rank, hasPaid) {
  if (!hasPaid || rank === MASK_TOKEN) return `${MASK_TOKEN}등`;
  if (rank === null) return '-등';
  return isNumericRank(rank) ? `${rank}등` : rank;   // '계산불가' 는 단위 없이
}
```

- **언제**: 한 화면에 분기가 많다(마스킹 · 미결제 · null · 상태문자열 · 단위).
- **기법**: API 응답 → **표시용 문자열 모델**로 미리 바꾸는 순수 함수를 둔다. 컴포넌트에는 분기가 남지 않는다.
- **장점**: 순수 함수라 `*.view.spec.ts` 로 경계값(null · 0 · 마스킹 · 상태문자열)을 표 형태로 테스트할 수 있다. 한 앱에 41파일 / spec 25개.
- **문서화 습관**: JSDoc 에 **티켓 번호**(TICKET-1 · TICKET-2)와 "반올림 아님 · 절삭" 같은 결정 근거를 남긴다.

### P7. null 표시 폴백 (값 표기)

| 방식 | 0 처리 | null 처리 | 비고 |
| --- | --- | --- | --- |
| `formatDisplay(v)` | `'0'` (`zeroValue` 옵션) | `'-'` (`fallbackValue`) | 소수점 · 절삭까지 처리. **표준** |
| `v ?? '-'` | 0 유지 ✅ | `'-'` | 단순 값 |
| `v \|\| '-'` | **`'-'` 로 바뀜** ⚠️ | `'-'` | 320건. 0이 실제 값이면 버그 |
| `renderObfuscatedNumber(d, '-')` | 경로별로 다름 ⚠️ | `'-'` | 아래 함정 참고 |
| `v != null ? `${v}점` : '-'` | 유지 | `'-'` | 단위 붙일 때 (P6 과 같음) |

- **`renderObfuscatedNumber` 의 0 함정** (공통 UI 라이브러리의 숫자 난독화 렌더러)
  - 유효한 난독화 객체(`values` 있음) → 난독화된 `0` 이 표시된다.
  - `values` 가 빈 배열이면 복호화 결과 0 이 `if (value)` 에 걸려 `fallback` 으로 간다(우연한 `'-'`).
  - → 0을 `'-'` 로 보이려면 **백엔드가 null 로** 보내는 게 정석이다. 공통 함수를 고치면 0이 실제 값인 다른 숫자까지 바뀐다.

### P8. JSX 인라인 조건 (노출 · 문구 · 값)

```tsx
// <app>/modules/<domain>/ui/ScoreSection.tsx
{(myScore != null || basisCode === 2) && (
  <div>
    {baseYear}년 기준 나의 {basisCode === 1 ? '기준 A' : '기준 A+B'} 점수
    {myScore != null ? `${myScore.toFixed(2)}점` : '계산불가'}
    {myScore != null
      ? <InfoText texts={BASIS_INFO_TEXTS(basisCode)} />
      : <InfoText texts={[{ text: '💡 B 점수를 계산할 수 없습니다. ...' }]} />}
  </div>
)}
```

- **언제**: 분기가 1~2개이고 이 화면에서만 쓴다.
- **노출 조건 설계**: "값이 있을 때만"이 기본이다. 다만 **기준을 사용자가 골랐다면 값이 없어도 박스는 유지**하고 상태 문구('계산불가')와 안내를 보인다 → 사용자가 "왜 비었는지"를 안다.
- **함정**: 같은 조건(`myScore != null`)이 3번 반복된다 → 분기가 더 늘면 P6(뷰모델)로 올린다.
- **함정**: `{nullable}년` 보간 → `"null년"` 이 찍힐 수 있다. 보간 값마다 null 가드가 필요하다.

### P9. 템플릿 함수 (파라미터로 문구 생성)

```ts
// <app>/entities/<domain>/libs/validation.ts
export const ERROR_MESSAGES_MIN_MAX = (min: number, max: number) => ({
  valueA: `값 A 는 ${min} 이상 ${max} 이하이어야 합니다.`, ...
});
```

- **언제**: 문구 구조는 같고 숫자만 바뀐다 ("다른 상수와 조합하는 템플릿 문자열만 상수화" 규칙).

### P10. 코드 → Tailwind 클래스 맵 (완성 리터럴)

```ts
// libs/shared/ui/<component>/libs/levelColor.const.ts
export const LEVEL_COLOR = { LEVEL_1: { bg: 'bg-level-1', text: ..., border: ... }, ..., NOT_AVAILABLE: {...} } as const;
```

- **언제**: 코드값으로 색 · 스타일이 바뀐다.
- **필수**:
  - 클래스는 **완성된 문자열 리터럴**로 쓴다 — `bg-${code}` 같은 보간은 Tailwind JIT 스캔이 못 잡는다.
  - 값이 없는 여러 상태(계산중 · 미제공 · 비로그인 · 미입력)는 **하나의 폴백 키**(`NOT_AVAILABLE`)를 공유한다.
- 단일 출처: 색 정의는 `tailwind.config.js`, 맵은 키 매핑만 한다.

---

## 3. 함정 목록 (자동 탐지 후보)

| # | 함정 | 탐지 신호 | 권장 수정 |
| --- | --- | --- | --- |
| T1 | **0 을 빈 값 취급** | `\|\| '-'`, `if (value)` 뒤 fallback | `?? '-'` · `!= null` · `formatDisplay` |
| T2 | 분기 간 **문구 복붙** | 같은 문자열 리터럴이 한 함수의 여러 분기에 등장 | P1 공통 base + spread |
| T3 | 도달 불가 분기 | 유니온 전체를 다룬 뒤의 `return []` · `default` | 삭제 또는 `never` 체크 |
| T4 | **미지 코드 폴백 방향** 미검토 | `default:` · `??` 에 근거 주석 없음 | 피해가 작은 쪽 + 주석 |
| T5 | nullable **문자열 보간** | `{x}년`, `` `${x}점` `` 에서 x 가 `\| null` 타입 | 보간 전 `!= null` 가드 |
| T6 | 매직 넘버 코드 | `=== 1 ?`, `=== '2' ?` (192건) | `CodeTable` 파생 상수 / 유니온 타입 |
| T7 | 같은 조건 반복 | JSX 안에 같은 `x != null` 이 3회 이상 | 뷰모델(P6)로 승격 |
| T8 | Tailwind 동적 클래스 | `` `bg-${...}` `` | P10 완성 리터럴 맵 |
| T9 | 공통 함수 수정으로 해결 | 공통 헬퍼의 fallback 규칙 변경 | 호출부 · 백엔드(null) 쪽에서 해결 |

---

## 4. 기법 선택 결정 트리

```
분기 대상이 "코드 → 라벨" 이고 공통코드에 있다?        → P4 labelByCode
분기 결과가 null/빈 값 표기다?                        → P7 (formatDisplay / ?? '-')
분기가 1~2개 · 이 화면 전용?                          → P8 JSX 인라인
코드 → 결과 1:1, 3개 이상?                            → P2 Record 맵 + ?? 폴백
한 코드의 결과가 다른 코드 결과의 상위집합?             → P1 base + spread
입력 상태(로딩/에러/파라미터)가 겹친다?                 → P5 가드 체인 → P2
한 화면 분기가 많고 경계값 테스트가 필요?               → P6 *.view.ts + spec
결과가 색·클래스?                                     → P10 완성 리터럴 맵
문구에 숫자만 바뀐다?                                 → P9 템플릿 함수
```

---

## 5. 자동화 프레임용 재료

### 5-1. 탐지 규칙 (정규식 1차 → AST 2차)

```yaml
rules:
  - id: T1-falsy-zero
    regex: "\\|\\| '-'"
    ast_check: "좌변 타입에 number 포함"        # 타입 정보로 오탐 제거
    severity: warn
    fix: "?? '-'"
  - id: T2-duplicated-branch-copy
    ast_check: "같은 함수 안 서로 다른 분기의 return 에 동일 StringLiteral ≥ 1"
    severity: info
    fix_template: P1
  - id: T5-nullable-interpolation
    ast_check: "JSXExpression/TemplateLiteral 의 식 타입이 T | null 이고 인접 텍스트가 한글 단위(점|등|년|명|%)"
    severity: warn
  - id: T6-magic-code-ternary
    regex: "=== ['\"]?[0-9]+['\"]? \\?"
    severity: info
    fix: "CodeTable 파생 상수 또는 유니온 리터럴 타입 확인"
  - id: T8-dynamic-tailwind
    regex: "`[^`]*(bg|text|border)-\\$\\{"
    severity: error
```

### 5-2. 패턴 메타데이터 스키마 (카탈로그 자동 생성용)

```json
{
  "id": "P1",
  "name": "코드→결과 함수 (base + 확장)",
  "changes": ["copy"],
  "input": "union code",
  "output": "{ text }[]",
  "fallback": "none (유니온 전부 처리)",
  "examples": ["<app>/entities/<domain>/libs/const.ts#BASIS_INFO_TEXTS"],
  "pitfalls": ["T2", "T3"],
  "test": "코드별 반환 길이·순서 스냅샷"
}
```

### 5-3. 리팩토링 체크리스트 (사람 · 에이전트 공통)

1. 분기 대상(문구 · 값 · 스타일 · 노출 · 동작)을 확인한다.
2. 입력 도메인을 전부 적는다: 유니온 값 + `null` + `0` + 미지 코드 + 마스킹 값.
3. 각 입력의 **기대 출력**을 표로 만든다 (= spec 의 테스트 케이스).
4. 미지 코드 폴백 방향을 정하고 근거를 주석으로 남긴다.
5. 4장 결정 트리로 기법을 고른다.
6. 공통 헬퍼 수정이 필요하면 영향 범위를 grep 하고, 가능하면 호출부에서 해결한다.
7. 문구는 바꾸지 않는다(기획 확인 사항) — 구조만 정리한다.

### 5-4. 다음 단계 아이디어

- T1(`|| '-'` 320건)부터 타입 정보로 number 필드만 걸러 실제 버그 후보 목록을 뽑는다.
- `*.view.spec.ts` 25개의 테스트 테이블 형식을 템플릿으로 추출 → 새 뷰모델 생성 시 spec 자동 생성.
- `CodeTable` 에 있는데 하드코딩 삼항으로 라벨을 쓰는 곳(T6 ∩ P4)을 교차 검색한다.
