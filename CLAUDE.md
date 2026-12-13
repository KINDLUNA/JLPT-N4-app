# N4 행군 — 작업 안내 (Claude Code용)

JLPT N4 오프라인 학습 PWA. 원래 명세는 [HANDOFF.md](HANDOFF.md) (배경·로드맵·제약). 이 문서는 그 뒤에 실제로 만든 것, 정한 것, 작업 방법을 정리한다.

## 사용자·운영

- 사용자는 한국어로 대화한다. 답변·UI·커밋 메시지는 한국어.
- 사용자는 군 복무 중이라 **휴대폰으로만** 앱을 쓰고, PC·터미널이 없다. 명령어를 쳐 달라고 하지 말고 직접 해서 결과를 알려 준다.
- 앱: https://kindluna.github.io/JLPT-N4-app/ (공개 레포, GitHub Pages)
- **배포 = `main`에 push.** `.github/workflows/pages.yml`이 `npm ci && npm test && npm run build` 후 Pages에 올린다. 작업 브랜치에 커밋 → 테스트·빌드 확인 → `main`으로 fast-forward push → Actions 성공 확인까지가 한 세트. 사용자는 인터넷이 될 때 앱을 열면 자동 업데이트된다(vite-plugin-pwa autoUpdate).
- 군 보안: 계정·서버·분석 도구·외부 전송 없음. 자유 입력 메모 기능 금지(부대·일정 정보가 들어갈 수 있음). '이 카드 이상해요'도 버튼 표시만 한다.

## 명령어

```bash
npm test          # vitest: 로직 단위 테스트 + 데이터 수량·무결성 (64개)
npm run build     # tsc + vite build → dist/
npx vite preview  # 빌드 결과 확인 (Playwright·Chromium이 환경에 설치돼 있음)
```

## 구조

- `src/lib/` 순수 로직 (화면과 분리, 대부분 테스트 있음)
  - `srs.ts` SM-2 변형(상수는 파일 위), 복습 큐, 약점 카드 / `plan.ts` 로드맵·할당량·복귀 모드·쉬는 날·연속 기록
  - `session.ts` 오늘 화면·복습 화면이 같이 쓰는 오늘 계획 / `quiz.ts` 퀴즈 7유형 생성 / `mock.ts` 모의고사 일정·채점
  - `conj.ts` 동사·형용사 활용 + 흔한 실수 오답 / `kanaword.ts` 가나 단어 로마자·혼동 오답 / `kana.ts` 가나 드릴
  - `badges.ts` 배지 판정 / `report.ts` 주간 리포트 / `backup.ts` JSON 백업·검증 / `db.ts` IndexedDB / `settings.ts` 작은 설정값
  - `date.ts` 날짜는 항상 **기기 로컬 'YYYY-MM-DD'** (UTC 쓰면 한국 오전 9시 전에 하루 밀림)
- `src/pages/` 화면, `src/components/` 공용 부품(QuestionView, Session의 SessionBar·SessionDone·ScoreRing 등)
- `src/App.tsx` 경로 표(ROUTES: 화면·제목·하단 탭). 해시 라우팅. 오늘 화면 외에는 지연 로딩.
- `src/data/*.json` 빌드된 콘텐츠 (직접 고치지 말 것 → 아래 "데이터")
- `scripts/` 데이터 빌드: `build-data.mjs`, `dict.mjs`(JMdict·KANJIDIC2 파서), `gen-kana.mjs`

## 데이터

원본은 `scripts/src/`에 직접 작성한 텍스트, `src/data/*.json`은 빌드 결과.

| 파일 | 형식 | 수량 |
|---|---|---|
| `vocab-n5.txt` / `vocab-n4.txt` | `표기\|읽기\|뜻` (가나 단어는 읽기 비움) | 702 / 801 |
| `kanji.txt` | `한자\|훈음\|음독\|훈독\|대표 어휘` (`@N5`/`@N4` 구역) | 100 / 200 |
| `grammar.txt` | `패턴\|접속\|뜻` + `- 예문(/로 덩어리, {}가 빈칸)\|해석[\|오답,오답,오답]` | 89 / 122 |
| `reading.txt` | `= 제목`, 본문, `~ 번역`, `? 질문\|정답\|오답×3` | 20 |
| `emoji.txt` | `표기\|이모지` (단어 카드 뒷면 그림) | 509 |

다시 빌드하는 법 (사전은 레포에 넣지 않는다, CC BY-SA):

```bash
mkdir -p /tmp/dict/kanjivg && cd /tmp/dict
curl -sSfO http://ftp.edrdg.org/pub/Nihongo/JMdict_e.gz
curl -sSfO http://ftp.edrdg.org/pub/Nihongo/kanjidic2.xml.gz
# 획순: kanji.txt의 각 한자 코드포인트(5자리 소문자 16진수)마다
# https://raw.githubusercontent.com/KanjiVG/kanjivg/master/kanji/<hex>.svg → kanjivg/<hex>.svg
node scripts/build-data.mjs /tmp/dict
```

`build-data.mjs`는 어휘 읽기를 JMdict와, 한자 음훈·획수를 KANJIDIC2와 대조하고 어긋나면 **실패**한다(품사 태그도 JMdict에서 붙임). 楽(락)·台(대)의 한국 음 경고 2건은 KANJIDIC 쪽 누락이라 무시해도 된다.

**사용자가 '이상한 카드 목록'을 보내면:** 각 줄 `카드id | 읽기 | 뜻`의 id로 `scripts/src/`의 해당 줄을 찾아 고치고 → 다시 빌드 → `npm test` → 배포.

⚠️ **카드 id는 사용자 학습 기록의 키다.** 어휘 id = `vocab:표기`(표기가 겹치면 `vocab:開く(ひらく)`), 한자 `kanji:字`, 문법 `grammar:패턴`. 표기·패턴을 바꾸거나 줄을 지우면 그 카드의 기록이 고아가 된다. 뜻·예문·읽기 수정은 안전.

## 저장 데이터 (IndexedDB `n4-haenggun` v1)

- `reviews`(카드별 SRS, 키 itemId) · `days`(날짜별 학습 시간·신규·복습·정답률·퀴즈 수) · `kv`(작은 값)
- kv 키: `settings`, `restDays`, `reports`, `kanaStats`, `quizStats`, `badges`, `badgeFlags`, `mocks`, `mockRun`, `checks:YYYY-MM-DD`
- **새 kv 키를 추가하면 `backup.ts`의 `KV_SHAPE`에도 모양을 추가**한다 (잘못된 값이 복원되면 화면이 안 열림).
- 저장소 구조를 바꾸려면 DB 버전을 올리고 마이그레이션을 써야 한다 (사용자 기기에 v1 데이터가 있음).

## 정해 둔 것과 이유

- 로드맵: 1단계 문자 12/14~12/27, 2단계 N5 ~1/31, 3단계 N4 ~3/14, 4단계 실전 ~4/10 (`plan.ts` STAGES). 신규 할당량은 매일 "남은 목표 ÷ 남은 학습일"로 다시 계산 → 뒤처짐·쉬는 날이 자동 재분배. 하루 상한 어휘 25·한자 8·문법 3.
- **복귀 모드**: 아침 기준 밀린 복습 > 100장이면 하루 복습 60장(자주 틀린 카드 먼저) + 신규 1/4. 명세의 "신규 0"은 다시 시작하기 막막해서 사용자와 바꿈.
- **쉬는 날**: 연속 기록을 끊지도 늘리지도 않음, 그날 신규 0.
- **약점 복습·퀴즈 오답은 SRS 일정을 바꾸지 않는다.** 미리 '좋음'을 주면 간격이 잘못 늘어나므로, 모르면 오늘 복습으로 당기기만(`pullDue`).
- 문법·문맥 빈칸 문제는 한국어 해석을 같이 보여 준다(없으면 정답이 여러 개일 수 있음).
- 퀴즈·모의고사는 한 유형이 1/3을 넘지 않게. 모의고사 4회(1/31·3/14·3/28·4/4, 모두 일요일), 3영역 15·25·10분, 합격 = 전체 70% + 영역별 40%(앱 자체 기준). 진행 중 상태는 `mockRun`에 저장해 이어 풀기.
- 활용 드릴: な형용사는 `conj.ts`의 `NA_ADJ` 목록만(사전 품사가 부정확), 경어 동사 제외, 3그룹은 가나로 출제(来ない 표기 구분 불가).
- 가나 '익힘' = 3번 이상 풀고 정답률 80% (`kana.ts` `mastered`, 진도·배지 공통).
- 다크 모드는 기기 설정 자동(`prefers-color-scheme`). 색은 `index.css` 변수로만.
- `prefers-reduced-motion`이면 모든 애니메이션 끔(획순은 완성된 글자로 보임).

## 확인 방법 (변경 후)

1. `npx tsc --noEmit -p . && npm test && npm run build`
2. `npx vite preview` + Playwright(375px 폭)로 바뀐 화면 실제 조작: 콘솔 오류 0, 가로 스크롤 없음, 오프라인(`context.setOffline(true)`)에서도 열리는지. 날짜가 걸린 기능은 `page.clock.setFixedTime`으로 단계를 맞춰 본다. 배지 축하 창이 클릭을 가리면 `page.addLocatorHandler`로 닫는다.
3. 테스트 브라우저에는 일본어 음성(TTS)이 없어 발음·청해는 실기기에서만 확인 가능.

## 아직 안 한 것 (사용자에게 제안했던 것)

- 다크 모드 수동 전환, 한자 쓰기 연습(시험에 안 나와 보류), 알림(서버 없이는 불가).
- 콘텐츠는 사람 검수 전이다. 사용자의 '이상한 카드' 목록으로 고쳐 나간다.
