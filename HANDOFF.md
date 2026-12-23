# MATH 1UP 개발 인계 문서

2026-12-23 · 운영 화면 `main` `2c677ad` · 운영 서버 Apps Script 버전 17

2026-12-23에 화면과 서버를 모두 배포했다. 운영 서버(버전 17)는 설정 두 줄을 빼면 `2c677ad`의 `Code.gs`와 같고, 직전 버전 16은 `b8d0eb6`의 `Code.gs`와 같다. 운영 데이터를 직접 고치거나 실제 학생 계정을 쓴 시험은 하지 않았다. 측정값과 미확인 항목은 [검증 결과](VALIDATION.md), 설계 근거는 [재구축 계획](docs/rebuild-plan.md)에 있다.

## 코드 구조

| | 이전(`main`) | 현재 |
|---|---|---|
| 화면 | `index.html` 한 파일에 스타일과 스크립트 포함 | `src/`의 독립 모듈 58개와 `app.css`를 `app.js`, `app.css`로 빌드 |
| 공유 값 | 전역 변수와 함수를 모두가 공유 | `src/state.js`의 `state`, 필기 상태는 `src/paper.js`의 `paper` |
| 클릭 처리 | 긴 조건문 | `src/actions.js`의 표(선택자 → 동작) |
| 이름 | `mount9`, `lock15`, `poll15` 등 버전 번호 | `mountAnnotation`, `lock`, `checkAccess` 등 역할 이름 |

`src/main.js`가 각 모듈의 `init…()`을 정해진 순서로 부른다. 순서가 동작에 영향을 주므로 바꿀 때는 화면 비교를 돌린다.

| 고칠 내용 | 파일 |
|---|---|
| 로그인, 기기 등록, 서버 통신 | `session` `device-key` `api` `boot` |
| 승인 확인, 화면 닫기 | `access` |
| 문항, 채점, 추천, 필터 | `problems` `similar-problems` `problem-lists` `filters` `strips` `bank-cache` `catalog` |
| 교육과정, 개념, 목차 | `curriculum` `curriculum-data` `concepts` `concept-data` `contents` `math` |
| 필기 | `pad`(열기·닫기) `paper`(그리기) `ink-layer`(바뀐 곳만 그리기) `pen-input`(펜·손가락) `paper-edit`(지우개·되돌리기) `submit` |
| 교사 첨삭 | `annotation`(도구·획·저장) `annotation-view`(손가락 스크롤·확대, 손바닥 무시) |
| 풀이노트, 첨삭, 코칭 | `notes` `annotation` `coaching` `teacher-desk` `note-status` `note-images` |
| 수업, 명단 | `classes` `roster` `roster-file` |
| 과제, 학습지, 통계, 리포트 | `tasks` `worksheets` `stats` `report` `answer-log` |
| 기기 간 동기화, 채점 전송, 백업 | `study-sync` `grading-queue` `records` `study-backup` |

`app.js`, `app.css`는 생성 파일이므로 직접 고치지 않는다.

## 바꾸면 안 되는 이름

문항 번호와 배열 순서, 서버 API 이름과 필드(`start16`, `sync5`, `thumbs23` 등), 브라우저 저장 키(`gb.u.…`), 시트 열, Drive 파일 ID, 트리거 함수(`deliverAlerts27`), 화면 주소(`#t-A01` 등). DOM id와 CSS 클래스의 숫자도 스타일과 묶여 있어 그대로 두었다.

## 제거한 코드

운영 주소에서 도달할 수 없거나 결과가 같은 중복만 지웠다.

- Claude 아티팩트용 저장 경로(`claude.use`, `DB`, `UID`, `USER`, `CANW`, `NOTESU`, `GTEACH`)와 이를 쓰던 비로그인 분기
- 대체된 옛 함수: 이전 `openNote`, `paintThumbs`, `saveCm`, `gSaveCm`, `courses20`과 연결된 클릭 처리
- 10곳에서 반복하던 권한 초기화 → `closeAccess`, `reopenAccess`
- 3곳에 있던 정답 판정 → `isCorrect`
- 2곳에 있던 취약 테마 계산 → `report.js`. 순위가 같은 테마의 순서는 리포트 화면에 보이는 순서로 통일했다
- 쓰이지 않는 스타일 `.nlay`, `.nlist`, `.dash`

## 동작이 달라진 부분

1. **연결 끊김.** 2분 30초 넘게 끊겨도 필기 화면이나 저장하지 않은 첨삭은 닫지 않고 안내만 한다. 서버가 승인 취소나 로그인 만료를 알리면 쓰는 중이라도 닫는다. 쓰던 것이 없으면 이전처럼 닫는다.
2. **첨삭 화면의 손바닥.** 펜을 한 번 쓰면 손가락과 손바닥은 무시한다. 먼저 닿은 손바닥보다 펜이 우선한다.
3. **채점 기록 중복.** 응답을 받지 못해 다시 보내는 기록에 표시를 붙이고, 서버가 이미 저장된 것을 건너뛴다. **새 서버가 필요하다.** 이미 쌓인 중복은 그대로다.
4. **반별 공유.** 공유 대상 `1-3`이 날짜로 바뀌지 않도록 텍스트로 저장한다. **새 서버가 필요하다.** 이미 날짜로 바뀐 칸은 원래 값을 추정하지 않으며, 선생님이 다시 고르면 된다.
5. 노트 수정본(손가락 필기, 손바닥, 지우개, 종이 추가 등)이 포함돼 있다.

## 서버(`Code.gs`)

- 제출: 권한 확인 → 그림을 Drive에 저장 → 잠금 → 기기와 권한을 **다시** 확인 → 회차를 정하고 시트에 추가. 잠금 안에서 거절되면 저장한 그림은 휴지통으로 보낸다.
- 동기화: 학생 기록 파일을 잠금 전에 읽는다. 그 사이 다른 기기가 저장했으면 잠금 안에서 다시 읽는다.
- 새 화면과 운영 서버, 이전 화면과 새 서버 조합이 모두 동작하므로 **화면과 서버를 따로 배포할 수 있다.**

## 검사

```sh
npm ci && npm test                                                    # 빌드 일치, 단위·서버 시험
node tests/browser/compare.cjs <이전 빌드> <새 빌드> <비공개 문항 폴더>   # 화면·요청·저장 기록 비교
node tests/browser/paper.cjs   <이전 빌드> <새 빌드> <비공개 문항 폴더>   # 필기 그림
node tests/browser/fixes.cjs   <새 빌드> <비공개 문항 폴더>              # 달라진 동작
node tests/upgrade.cjs <운영 중인 Code.gs>                              # 기존 데이터 보존, 되돌리기
node tests/browser/speed.cjs   <비공개 문항 폴더> <빌드>...              # 속도
```

브라우저 검사에는 Chrome과 `playwright-core`가 필요하다. 빌드 폴더에는 `index.html`, `app.js`, `app.css`, `app.webmanifest`, `katex/`를 둔다. `Code.gs`를 함께 두면 그 서버로 비교한다. 비공개 문항 폴더(`data.json`, `s/`, `v28/`)는 저장소에 넣지 않는다.

## 배포

사용자 승인 후에만 한다. 화면을 먼저 배포하고 며칠 확인한 뒤 서버를 배포하는 순서를 권한다.

**화면**
1. 현재 `main` 커밋을 기록한다.
2. `npm test` 통과를 확인하고 브랜치를 `main`에 병합한다. `index.html`, `app.js`, `app.css`는 반드시 함께 올린다.
3. 기존 QR 주소에서 로그인, 필기, 제출, 첨삭을 확인한다.

**서버**
1. `clasp list-deployments`와 `clasp pull --versionNumber <번호>`로 운영 버전과 소스를 저장소 밖에 내려받아 비교한다. 위에 적은 상태와 달라졌으면 덮어쓰지 말고 차이를 먼저 확인한다.
2. 내려받은 운영 코드로 `tests/upgrade.cjs`를 통과시킨 뒤 `clasp push`로 올린다. **`CLIENT_ID`와 `TEACHER_EMAILS`는 운영 값을 유지**한다. 저장소에는 예시 값만 있다.
3. `clasp create-version` 뒤 `clasp update-deployment <기존 배포 ID> -V <번호>`로 바꾼다. 새 배포를 만들면 주소가 바뀐다.
4. 시험 계정으로 제출, 재제출, 두 기기 동기화를 확인한다.

## 복구

- 화면: `main`의 병합을 되돌리는 커밋을 올린다.
- 서버: `clasp update-deployment <기존 배포 ID> -V 16`처럼 같은 배포에서 이전 버전을 다시 고른다.
- 시트와 Drive는 과거 상태로 덮어쓰지 않는다. 새로 제출된 풀이가 사라진다. 데이터 형식은 바뀌지 않아 그대로 읽을 수 있다.

## 남은 문제

- `prepareSpeed16()`은 테마가 146개일 때만 실행된다. 운영 화면의 테마는 153개로 기록돼 있다. 문항 목록을 다시 만들 때 확인한다.
- 첨삭 저장(`comment`)은 잠금 안에서 풀이노트 시트 전체를 읽는다. 제출이 많이 쌓이면 다음 개선 대상이다.
- 푸시 알림과 갤럭시 웨일 알림은 보류 상태다.
