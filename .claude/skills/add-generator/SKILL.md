---
name: add-generator
description: dev-generator 프레임에 새 코드 생성기(메뉴의 "준비 중" 단계 — UI 컴포넌트, 페이지 조립, 목 데이터·테스트 등)를 추가하는 절차. Generator 플러그인 구현, registry · 메뉴 연결, 검증 추가, 문서화까지.
---

# 새 생성기 추가

프레임은 `Generator` 플러그인(`src/shared/lib/generator.ts`)을 꽂는 구조다. 작업 화면(입력 · 레벨 탭 · 출력 · 프리셋 · 설정 · 쌓기)은 `src/pages/generator` 의 `GeneratorPage` 가 공통으로 제공한다. 폴더는 FSD 규칙(`docs/architecture.md`)을 따른다.

## 1. 설계 먼저

- 먼저 `dev-generator` 스킬의 "요청 검토" 로 새 생성기가 필요한지 따져 본다 (기존 단계의 레벨 · 출력 방식 · 예시로 되면 새로 만들지 않는다).
- 입력(Input)과 설정(Settings) 모델을 정한다. 1단계(API 연동)의 결과를 이어받을지 결정 — 예: 상태 · 폼(`features/form-codegen`)은 `api-query:stack` 의 `ApiInput` 을 가져와 입력에 복사해 두고, 레벨별 훅 이름 · 인자 모양은 `entities/api` 의 `buildSpec` 으로 다시 계산한다.
- 파일 경로는 프레임 공통 폴더 구조를 따른다 — `generate(…, project)` 의 `project.structure` 와 `shared/config/structure.ts` 규칙표로 정하고, 출력 패널 칩은 `FilesAside: StructurePickerCompact` (`@/shared/ui`).
- 같은 레벨을 다른 방식(라이브러리 등)으로도 만들어야 하면 `Generator.variants`(출력 방식 탭)를 쓴다 — 고른 값이 `generate(…, variants)` 로 온다. 예: 상태 · 폼의 폼 방식 · 화면 상태.
- 레벨 1~5 의 차이를 표로 정한다 (L3 = 팀 표준, L5 = 고급). `docs/api-generator.md` 의 레벨 표 참고.
- 사용자에게 레벨 3 의 팀 관례(파일 위치 · 이름 규칙)를 확인한다.

## 2. 구현

```
src/features/<name>-codegen/        # 생성기 = feature 슬라이스
├─ model/generator.ts   # export const <name>Generator: Generator<Input, Settings>
├─ model/levels.ts · samples.ts · constants.ts · types.ts   # 레벨 설명 · 예시 · 선택지 · 타입
├─ model/use<Name>Form.ts   # 입력 화면 커스텀 훅 (상태 · 동작)
├─ lib/generate.ts · validate.ts   # generate() (+ generateMany/itemKey/itemLabel), validate()
├─ ui/<Name>Form.tsx    # 입력 화면 조립 (섹션은 ui/sections/, @/shared/ui 의 Section · Field · ChipGroup …)
└─ index.ts             # 공개 API: 생성기 + 다른 페이지가 쓸 함수만
src/entities/<name>/                # 입력 모델 · 해석 규칙이 다른 기능에서도 쓰이면 entity 로 (이 생성기만 쓰면 슬라이스 안 model/ — entities 끼리는 서로 못 가져옴)
├─ model/types.ts       # Input, Settings, 기본값
└─ index.ts
```

- 다른 feature(예: `api-codegen`)의 결과가 필요하면 feature 끼리 import 하지 말고, 공통 모델은 `entities` 로 내리거나 `pages` 에서 조립한다. 앞 단계 결과는 localStorage(`api-query:stack`) 로 읽는 방법도 있다.
- `src/app/registry.ts` 의 `GENERATORS` 에 추가.
- `src/shared/config/menu.ts` 에서 해당 단계 항목의 `status: 'ready'`, `generatorId: '<id>'`.
- 저장 키는 자동으로 `dev-generator:<id>:input|settings|level|presets|stack` (`shared/config/storage.ts` 의 `workspaceKeys`). 다른 화면에서 읽을 키는 `STORAGE_KEY` 에 추가.
- 예시(samples)는 상품 · 주문 같은 일반 도메인. 사내 데이터 금지.

## 3. 검증

- 생성 결과가 TypeScript 라면 `scripts/verify.mjs` 처럼 케이스 × 레벨로 파일을 만들어 `tsc` 로 검사하는 단계를 추가한다 (생성기별 스크립트를 만들어 `npm run verify` 끝에 잇는다 — 예: `scripts/verify-form.mjs`, 1단계 생성 코드와 같은 폴더에 써서 함께 검사).
- 실행 가능한 코드(훅 · 유틸)라면 실행 검사도 추가. React 컴포넌트는 최소한 타입 검사 + 브라우저 렌더 확인.
- `npm run build`, `npm run verify`(FSD 규칙 포함), 브라우저 라이트 · 다크 확인.

## 4. 문서

- `docs/<name>-generator.md` 새로 작성 (입력 · 레벨 표 · 규칙 · 한계) + `docs/README.md` 목록에 추가.
- `docs/architecture.md` 메뉴 표, `docs/roadmap.md` 단계 표, 루트 README, `docs/changelog.md`.
- `update-docs` 스킬 절차로 마무리.
